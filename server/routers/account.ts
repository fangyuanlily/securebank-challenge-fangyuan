import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../trpc";
import { db } from "@/lib/db";
import { accounts, transactions } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { validateCardNumber } from "@/lib/validation";
import { randomInt } from "crypto";

// SEC-302: Use cryptographically secure random number generation for account numbers
// Math.random() is predictable and not suitable for financial data
function generateAccountNumber(): string {
  // Generate a secure random integer between 0 and 999999999 (9 digits)
  // Then pad to 10 digits to ensure consistent length
  const randomNum = randomInt(0, 1000000000);
  return randomNum.toString().padStart(10, "0");
}

export const accountRouter = router({
  createAccount: protectedProcedure
    .input(
      z.object({
        accountType: z.enum(["checking", "savings"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Check if user already has an account of this type
        const existingAccount = await db
          .select()
          .from(accounts)
          .where(and(eq(accounts.userId, ctx.user.id), eq(accounts.accountType, input.accountType)))
          .get();

        if (existingAccount) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `You already have a ${input.accountType} account`,
          });
        }

        let accountNumber;
        let isUnique = false;

        // Generate unique account number
        while (!isUnique) {
          accountNumber = generateAccountNumber();
          const existing = await db.select().from(accounts).where(eq(accounts.accountNumber, accountNumber)).get();
          isUnique = !existing;
        }

        // Insert account into database
        await db.insert(accounts).values({
          userId: ctx.user.id,
          accountNumber: accountNumber!,
          accountType: input.accountType,
          balance: 0,
          status: "active",
        });

        // Fetch the created account from database
        const account = await db.select().from(accounts).where(eq(accounts.accountNumber, accountNumber!)).get();

        // Verify account was successfully created and retrieved
        if (!account) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Account creation succeeded but failed to retrieve account data",
          });
        }

        // Only return actual database data, never hardcoded fallback values
        return account;
      } catch (error) {
        // Re-throw TRPCErrors as-is (they already have proper error codes and messages)
        if (error instanceof TRPCError) {
          throw error;
        }

        // Wrap unexpected errors in TRPCError
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: error instanceof Error ? error.message : "Failed to create account",
          cause: error,
        });
      }
    }),

  getAccounts: protectedProcedure.query(async ({ ctx }) => {
    const userAccounts = await db.select().from(accounts).where(eq(accounts.userId, ctx.user.id));

    return userAccounts;
  }),

  fundAccount: protectedProcedure
    .input(
      z.object({
        accountId: z.number(),
        amount: z.number().positive(),
        fundingSource: z
          .object({
            type: z.enum(["card", "bank"]),
            accountNumber: z.string(),
            routingNumber: z.string().optional(),
          })
          .refine(
            (data) => {
              // Validate card number if funding type is "card"
              if (data.type === "card") {
                const result = validateCardNumber(data.accountNumber);
                return result.isValid;
              }
              // Bank account validation (basic check)
              return /^\d+$/.test(data.accountNumber);
            },
            (data) => {
              if (data.type === "card") {
                const result = validateCardNumber(data.accountNumber);
                return { message: result.error || "Invalid card number", path: ["fundingSource", "accountNumber"] };
              }
              return { message: "Invalid account number", path: ["fundingSource", "accountNumber"] };
            }
          ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const amount = parseFloat(input.amount.toString());

      // Verify account belongs to user
      const account = await db
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, input.accountId), eq(accounts.userId, ctx.user.id)))
        .get();

      if (!account) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Account not found",
        });
      }

      if (account.status !== "active") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Account is not active",
        });
      }

      // Calculate new balance
      const newBalance = account.balance + amount;

      // Use database transaction to ensure atomicity: transaction record and balance update must both succeed or both fail
      const result = await db.transaction(async (tx) => {
        // Create transaction record
        await tx.insert(transactions).values({
          accountId: input.accountId,
          type: "deposit",
          amount,
          description: `Funding from ${input.fundingSource.type}`,
          status: "completed",
          processedAt: new Date().toISOString(),
        });

        // Update account balance in database
        await tx
          .update(accounts)
          .set({
            balance: newBalance,
          })
          .where(eq(accounts.id, input.accountId));

        // Fetch the updated account to get the actual balance from database
        const updatedAccount = await tx
          .select()
          .from(accounts)
          .where(eq(accounts.id, input.accountId))
          .get();

        if (!updatedAccount) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to retrieve updated account after balance update",
          });
        }

        // Fetch the most recent transaction for this account to return
        const transaction = await tx
          .select()
          .from(transactions)
          .where(eq(transactions.accountId, input.accountId))
          .orderBy(desc(transactions.createdAt))
          .limit(1)
          .get();

        return {
          updatedAccount,
          transaction: transaction || null,
        };
      });

      return {
        transaction: result.transaction,
        newBalance: result.updatedAccount.balance, // Return actual balance from database
      };
    }),

  getTransactions: protectedProcedure
    .input(
      z.object({
        accountId: z.number(),
      })
    )
    .query(async ({ input, ctx }) => {
      // Verify account belongs to user
      const account = await db
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, input.accountId), eq(accounts.userId, ctx.user.id)))
        .get();

      if (!account) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Account not found",
        });
      }

      // Fetch all transactions for this account, ordered by creation date descending (newest first)
      // This ensures all transactions are included regardless of type or status
      const accountTransactions = await db
        .select()
        .from(transactions)
        .where(eq(transactions.accountId, input.accountId))
        .orderBy(desc(transactions.createdAt));

      const enrichedTransactions = [];
      for (const transaction of accountTransactions) {
        const accountDetails = await db.select().from(accounts).where(eq(accounts.id, transaction.accountId)).get();

        enrichedTransactions.push({
          ...transaction,
          accountType: accountDetails?.accountType,
        });
      }

      return enrichedTransactions;
    }),
});
