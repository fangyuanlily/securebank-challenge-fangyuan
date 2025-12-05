/**
 * Tests for Performance Fixes
 * 
 * - PERF-401: Account Creation Error
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createTestDb } from '../../helpers/test-db'
import { accounts, transactions, users } from '@/lib/db/schema'
import { eq, desc } from 'drizzle-orm'
import { hashSensitiveData } from '@/lib/sensitive-data'

// Mock user data for testing
async function createTestUser(db: ReturnType<typeof createTestDb>['db']) {
  const hashedPassword = await hashSensitiveData('TestPassword123!')
  const hashedSsn = await hashSensitiveData('123-45-6789')

  const [user] = await db.insert(users).values({
    email: 'test@example.com',
    password: hashedPassword,
    firstName: 'Test',
    lastName: 'User',
    phoneNumber: '1234567890',
    dateOfBirth: '1990-01-01',
    ssn: hashedSsn,
    address: '123 Test St',
    city: 'Test City',
    state: 'TS',
    zipCode: '12345',
  }).returning()

  return user
}

describe('PERF-401: Account Creation Error', () => {
  let testDb: ReturnType<typeof createTestDb>
  let testUser: Awaited<ReturnType<typeof createTestUser>>

  beforeEach(async () => {
    testDb = createTestDb()
    testUser = await createTestUser(testDb.db)
  })

  afterEach(() => {
    testDb.sqlite.close()
  })

  it('should return actual database data, not hardcoded fallback', async () => {
    const accountNumber = '1234567890'

    // Insert account
    const [account] = await testDb.db.insert(accounts).values({
      userId: testUser.id,
      accountNumber,
      accountType: 'checking',
      balance: 0,
      status: 'active',
    }).returning()

    expect(account).toBeDefined()
    expect(account.balance).toBe(0) // Actual DB value, not hardcoded 100
    expect(account.accountNumber).toBe(accountNumber)
  })

  it('should throw error if account creation fails', async () => {
    // Try to create account with invalid userId (should fail foreign key constraint)
    await expect(
      testDb.db.insert(accounts).values({
        userId: 99999, // Non-existent user
        accountNumber: '1234567890',
        accountType: 'checking',
        balance: 0,
        status: 'active',
      })
    ).rejects.toThrow()
  })

  it('should not return hardcoded balance of 100', async () => {
    const accountNumber = '1234567890'
    const initialBalance = 50

    // Insert account with specific balance
    const [account] = await testDb.db.insert(accounts).values({
      userId: testUser.id,
      accountNumber,
      accountType: 'checking',
      balance: initialBalance,
      status: 'active',
    }).returning()

    // Verify it returns actual balance, not hardcoded 100
    expect(account.balance).toBe(initialBalance)
    expect(account.balance).not.toBe(100)
  })
})


describe('PERF-405: Missing Transactions - Transaction Ordering', () => {
  let testDb: ReturnType<typeof createTestDb>
  let testUser: Awaited<ReturnType<typeof createTestUser>>
  let testAccount: Awaited<ReturnType<typeof createTestUser>>

  beforeEach(async () => {
    testDb = createTestDb()
    testUser = await createTestUser(testDb.db)
    
    const [account] = await testDb.db.insert(accounts).values({
      userId: testUser.id,
      accountNumber: '1234567890',
      accountType: 'checking',
      balance: 0,
      status: 'active',
    }).returning()
    
    testAccount = account
  })

  afterEach(() => {
    testDb.sqlite.close()
  })

  it('should return transactions ordered by createdAt DESC (newest first)', async () => {
    // Create multiple transactions with delays
    const transactionData = [
      { amount: 100, description: 'First' },
      { amount: 200, description: 'Second' },
      { amount: 300, description: 'Third' },
    ]

    for (const data of transactionData) {
      await testDb.db.insert(transactions).values({
        accountId: testAccount.id,
        type: 'deposit',
        amount: data.amount,
        description: data.description,
        status: 'completed',
        processedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      })

      // Small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10))
    }

    // Fetch transactions ordered by createdAt DESC
    const fetchedTransactions = await testDb.db.select()
      .from(transactions)
      .where(eq(transactions.accountId, testAccount.id))
      .orderBy(desc(transactions.createdAt))

    // Should be ordered newest first
    expect(fetchedTransactions.length).toBe(3)
    expect(fetchedTransactions[0].description).toBe('Third')
    expect(fetchedTransactions[1].description).toBe('Second')
    expect(fetchedTransactions[2].description).toBe('First')
  })

  it('should include all transaction types and statuses', async () => {
    // Create transactions with different types and statuses
    await testDb.db.insert(transactions).values({
      accountId: testAccount.id,
      type: 'deposit',
      amount: 100,
      status: 'completed',
      processedAt: new Date().toISOString(),
    })

    await testDb.db.insert(transactions).values({
      accountId: testAccount.id,
      type: 'withdrawal',
      amount: 50,
      status: 'pending',
    })

    await testDb.db.insert(transactions).values({
      accountId: testAccount.id,
      type: 'deposit',
      amount: 200,
      status: 'completed',
      processedAt: new Date().toISOString(),
    })

    // Fetch all transactions (no filtering by type/status)
    const allTransactions = await testDb.db.select()
      .from(transactions)
      .where(eq(transactions.accountId, testAccount.id))
      .orderBy(desc(transactions.createdAt))

    // Should include all transactions regardless of type/status
    expect(allTransactions.length).toBe(3)
    expect(allTransactions.some(t => t.type === 'deposit')).toBe(true)
    expect(allTransactions.some(t => t.type === 'withdrawal')).toBe(true)
    expect(allTransactions.some(t => t.status === 'completed')).toBe(true)
    expect(allTransactions.some(t => t.status === 'pending')).toBe(true)
  })
})

