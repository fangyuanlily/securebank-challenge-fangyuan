/**
 * Tests for SEC-301: SSN Storage
 * 
 * Tests that sensitive data is properly hashed and sanitized
 */

import { describe, it, expect } from 'vitest'
import {
  hashSensitiveData,
  verifySensitiveData,
  sanitizeUserData,
  isSensitiveField,
  hashMultipleFields,
  SENSITIVE_FIELDS,
} from '@/lib/sensitive-data'

describe('SEC-301: SSN Storage - Sensitive Data Protection', () => {
  describe('hashSensitiveData', () => {
    it('should hash sensitive data using bcrypt', async () => {
      const ssn = '123-45-6789'
      const hash = await hashSensitiveData(ssn)

      // Verify hash is different from original
      expect(hash).not.toBe(ssn)
      expect(hash.length).toBeGreaterThan(0)
      // bcrypt hashes start with $2a$, $2b$, or $2y$
      expect(hash).toMatch(/^\$2[aby]\$/)
    })

    it('should produce different hashes for same input (salt works)', async () => {
      const ssn = '123-45-6789'
      const hash1 = await hashSensitiveData(ssn)
      const hash2 = await hashSensitiveData(ssn)

      // Same input should produce different hashes due to salt
      expect(hash1).not.toBe(hash2)
    })

    it('should throw error for empty or whitespace-only string', async () => {
      await expect(hashSensitiveData('')).rejects.toThrow('Cannot hash empty')
      await expect(hashSensitiveData('   ')).rejects.toThrow('Cannot hash empty')
    })

    it('should hash various sensitive data formats', async () => {
      const testCases = [
        '123-45-6789',
        '123456789',
        'SSN-123-45-6789',
      ]

      for (const data of testCases) {
        const hash = await hashSensitiveData(data)
        expect(hash).toMatch(/^\$2[aby]\$/)
        expect(hash).not.toBe(data)
      }
    })
  })

  describe('verifySensitiveData', () => {
    it('should verify correct plaintext against hash', async () => {
      const ssn = '123-45-6789'
      const hash = await hashSensitiveData(ssn)

      const isValid = await verifySensitiveData(ssn, hash)
      expect(isValid).toBe(true)
    })

    it('should reject incorrect plaintext', async () => {
      const ssn = '123-45-6789'
      const hash = await hashSensitiveData(ssn)

      const isValid = await verifySensitiveData('999-99-9999', hash)
      expect(isValid).toBe(false)
    })

    it('should return false for empty values', async () => {
      const hash = await hashSensitiveData('123-45-6789')

      expect(await verifySensitiveData('', hash)).toBe(false)
      expect(await verifySensitiveData('123-45-6789', '')).toBe(false)
      expect(await verifySensitiveData('', '')).toBe(false)
    })
  })

  describe('sanitizeUserData', () => {
    it('should remove all sensitive fields from user data', () => {
      const userData = {
        id: 1,
        email: 'test@example.com',
        password: 'hashedpassword',
        ssn: 'hashedssn',
        creditCardNumber: 'hashedcard',
        firstName: 'John',
        lastName: 'Doe',
      }

      const sanitized = sanitizeUserData(userData)

      // Sensitive fields should be removed
      expect(sanitized).not.toHaveProperty('password')
      expect(sanitized).not.toHaveProperty('ssn')
      expect(sanitized).not.toHaveProperty('creditCardNumber')

      // Non-sensitive fields should remain
      expect(sanitized).toHaveProperty('id', 1)
      expect(sanitized).toHaveProperty('email', 'test@example.com')
      expect(sanitized).toHaveProperty('firstName', 'John')
      expect(sanitized).toHaveProperty('lastName', 'Doe')
    })

    it('should handle objects without sensitive fields', () => {
      const userData = {
        id: 1,
        email: 'test@example.com',
        firstName: 'John',
      }

      const sanitized = sanitizeUserData(userData)
      expect(sanitized).toEqual(userData)
    })

    it('should not mutate original object', () => {
      const userData = {
        id: 1,
        email: 'test@example.com',
        password: 'hashedpassword',
      }

      const sanitized = sanitizeUserData(userData)

      // Original should still have password
      expect(userData).toHaveProperty('password')
      // Sanitized should not
      expect(sanitized).not.toHaveProperty('password')
    })
  })

  describe('isSensitiveField', () => {
    it('should identify sensitive fields correctly', () => {
      expect(isSensitiveField('password')).toBe(true)
      expect(isSensitiveField('ssn')).toBe(true)
      expect(isSensitiveField('creditCardNumber')).toBe(true)
      expect(isSensitiveField('bankAccountNumber')).toBe(true)
      expect(isSensitiveField('routingNumber')).toBe(true)
    })

    it('should reject non-sensitive fields', () => {
      expect(isSensitiveField('email')).toBe(false)
      expect(isSensitiveField('firstName')).toBe(false)
      expect(isSensitiveField('id')).toBe(false)
    })
  })

  describe('hashMultipleFields', () => {
    it('should hash multiple fields in parallel', async () => {
      const dataMap = {
        ssn: '123-45-6789',
        creditCard: '4111111111111111',
      }

      const hashed = await hashMultipleFields(dataMap)

      // All fields should be hashed
      expect(hashed.ssn).toMatch(/^\$2[aby]\$/)
      expect(hashed.creditCard).toMatch(/^\$2[aby]\$/)

      // Original values should not appear
      expect(hashed.ssn).not.toBe(dataMap.ssn)
      expect(hashed.creditCard).not.toBe(dataMap.creditCard)
    })

    it('should handle single field', async () => {
      const dataMap = {
        ssn: '123-45-6789',
      }

      const hashed = await hashMultipleFields(dataMap)
      expect(hashed.ssn).toMatch(/^\$2[aby]\$/)
      expect(hashed.ssn).not.toBe(dataMap.ssn)
    })
  })
})

