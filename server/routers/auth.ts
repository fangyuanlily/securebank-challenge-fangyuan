import { z } from "zod";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../trpc";
import { db } from "@/lib/db";
import { users, sessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { hashSensitiveData, sanitizeUserData } from "@/lib/sensitive-data";
import { validateDateOfBirth, validatePassword, validateEmail } from "@/lib/validation";

export const authRouter = router({
  signup: publicProcedure
      .input(
      z.object({
        email: z
          .string()
          .min(1, "Email is required")
          .refine(
            (email) => {
              const result = validateEmail(email);
              return result.isValid;
            },
            (email) => {
              const result = validateEmail(email);
              return { message: result.error || "Invalid email address" };
            }
          )
          .transform((email) => {
            // VAL-201: Normalize email to lowercase, but validation will have already checked format
            const result = validateEmail(email);
            return result.normalizedEmail || email.toLowerCase();
          }),
        password: z
          .string()
          .min(1, "Password is required")
          .refine(
            (password) => {
              const result = validatePassword(password);
              return result.isValid;
            },
            (password) => {
              const result = validatePassword(password);
              return { message: result.error || "Invalid password" };
            }
          ),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        phoneNumber: z.string().regex(/^\+?\d{10,15}$/),
        // dateOfBirth: z
        //   .string()
        //   .min(1, "Date of birth is required")
        //   .refine(
        //     (date) => {
        //       const result = validateDateOfBirth(date);
        //       return result.isValid;
        //     },
        //     (date) => {
        //       const result = validateDateOfBirth(date);
        //       return { message: result.error || "Invalid date of birth" };
        //     }
        //   ),
        dateOfBirth: z
          .string()
          .min(1, "Date of birth is required") // No validation here, it's handled in the frontend 
          .refine(
            (date) => {
              const result = validateDateOfBirth(date);
              return result.isValid;
            },
            (date) => {
              const result = validateDateOfBirth(date);
              return { message: result.error || "Invalid date of birth" };
            }
          ),
        ssn: z.string().regex(/^\d{9}$/),
        address: z.string().min(1),
        city: z.string().min(1),
        state: z.string().length(2).toUpperCase(),
        zipCode: z.string().regex(/^\d{5}$/),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const existingUser = await db.select().from(users).where(eq(users.email, input.email)).get();

      if (existingUser) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "User already exists",
        });
      }

      const hashedPassword = await bcrypt.hash(input.password, 10);
      
      // SEC-301: Hash SSN before storing in database (one-way hash, cannot be decrypted)
      // Using centralized sensitive data handler for consistency and maintainability
      const hashedSsn = await hashSensitiveData(input.ssn);

      await db.insert(users).values({
        ...input,
        password: hashedPassword,
        ssn: hashedSsn, // Store hashed SSN (irreversible)
      });

      // Fetch the created user
      const user = await db.select().from(users).where(eq(users.email, input.email)).get();

      if (!user) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create user",
        });
      }

      // SEC-304: Invalidate all existing sessions before creating new one
      // This ensures only one active session per user for better security
      await db.delete(sessions).where(eq(sessions.userId, user.id));

      // Create new session
      const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || "temporary-secret-for-interview", {
        expiresIn: "7d",
      });

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      await db.insert(sessions).values({
        userId: user.id,
        token,
        expiresAt: expiresAt.toISOString(),
      });

      // Set cookie
      if ("setHeader" in ctx.res) {
        ctx.res.setHeader("Set-Cookie", `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`);
      } else {
        (ctx.res as Headers).set("Set-Cookie", `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`);
      }

      // SEC-301: Remove all sensitive fields before returning user data to client
      // Using centralized sanitization function for consistency and security
      const safeUser = sanitizeUserData(user);
      return { user: safeUser, token };
    }),

  login: publicProcedure
    .input(
      z.object({
        email: z
          .string()
          .min(1, "Email is required")
          .refine(
            (email) => {
              const result = validateEmail(email);
              return result.isValid;
            },
            (email) => {
              const result = validateEmail(email);
              return { message: result.error || "Invalid email address" };
            }
          )
          .transform((email) => {
            // VAL-201: Normalize email to lowercase for consistent lookup
            const result = validateEmail(email);
            return result.normalizedEmail || email.toLowerCase();
          }),
        password: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const user = await db.select().from(users).where(eq(users.email, input.email)).get();

      if (!user) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid credentials",
        });
      }

      const validPassword = await bcrypt.compare(input.password, user.password);

      if (!validPassword) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid credentials",
        });
      }

      // SEC-304: Invalidate all existing sessions before creating new one
      // This ensures only one active session per user for better security
      await db.delete(sessions).where(eq(sessions.userId, user.id));

      const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || "temporary-secret-for-interview", {
        expiresIn: "7d",
      });

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      await db.insert(sessions).values({
        userId: user.id,
        token,
        expiresAt: expiresAt.toISOString(),
      });

      if ("setHeader" in ctx.res) {
        ctx.res.setHeader("Set-Cookie", `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`);
      } else {
        (ctx.res as Headers).set("Set-Cookie", `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`);
      }

      // SEC-301: Remove all sensitive fields before returning user data to client
      // Using centralized sanitization function for consistency and security
      const safeUser = sanitizeUserData(user);
      return { user: safeUser, token };
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    let sessionDeleted = false;

    if (ctx.user) {
      // PERF-402: Extract token and verify session exists before deletion
      let token: string | undefined;
      if ("cookies" in ctx.req) {
        token = (ctx.req as { cookies: { session?: string } }).cookies.session;
      } else {
        const cookieHeader = ctx.req.headers.get?.("cookie") || (ctx.req.headers as { cookie?: string }).cookie;
        token = cookieHeader
          ?.split("; ")
          .find((c: string) => c.startsWith("session="))
          ?.split("=")[1];
      }

      if (token) {
        // PERF-402: Verify session exists before attempting deletion
        const session = await db.select().from(sessions).where(eq(sessions.token, token)).get();
        
        if (session) {
          console.log(`[PERF-402] Logout: Session found for user ${ctx.user.id}, attempting deletion...`);
          
          // PERF-402: Delete session and verify it was actually deleted
          await db.delete(sessions).where(eq(sessions.token, token));
          
          // PERF-402: Verify session was actually deleted
          const deletedSession = await db.select().from(sessions).where(eq(sessions.token, token)).get();
          sessionDeleted = !deletedSession;
          
          if (sessionDeleted) {
            console.log(`[PERF-402] Logout: Session successfully deleted for user ${ctx.user.id}`);
          } else {
            console.error(`[PERF-402] Logout: Session deletion verification failed for user ${ctx.user.id}`);
          }
        } else {
          // PERF-402: Session doesn't exist - this is fine, goal is achieved (no session)
          console.log(`[PERF-402] Logout: No session found for token (user ${ctx.user.id}) - session may have been already deleted or expired`);
          sessionDeleted = true; // Session doesn't exist = logout successful
        }
      } else {
        // PERF-402: No token found - this is also fine for logout (no active session)
        console.log(`[PERF-402] Logout: No token found in request (user ${ctx.user.id}) - logout successful`);
        sessionDeleted = true; // No token = logout successful
      }
    } else {
      // PERF-402: No user in context - already logged out
      sessionDeleted = true;
    }

    // Always clear cookie regardless of database deletion status
    if ("setHeader" in ctx.res) {
      ctx.res.setHeader("Set-Cookie", `session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    } else {
      (ctx.res as Headers).set("Set-Cookie", `session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    }

    // PERF-402: Return accurate status based on whether session was actually deleted
    if (!ctx.user) {
      return { success: true, message: "No active session" };
    }

    if (sessionDeleted) {
      return { success: true, message: "Logged out successfully" };
    } else {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to delete session. Session may still be active.",
      });
    }
  }),
});
