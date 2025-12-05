/**
 * Tests for Critical Validation Fixes
 * 
 * - VAL-202: Date of Birth Validation
 * - VAL-206: Card Number Validation
 * - VAL-208: Weak Password Requirements
 */

import { describe, it, expect } from 'vitest'
import {
  validateDateOfBirth,
  validatePassword,
  validateCardNumber,
  calculateAge,
  getMaxDateOfBirth,
} from '@/lib/validation'

describe('VAL-202: Date of Birth Validation', () => {
  describe('validateDateOfBirth', () => {
    it('should accept valid date for 18+ year old user', () => {
      // Calculate date 20 years ago
      const twentyYearsAgo = new Date()
      twentyYearsAgo.setFullYear(twentyYearsAgo.getFullYear() - 20)
      const dateStr = twentyYearsAgo.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(true)
      expect(result.error).toBeUndefined()
    })

    it('should reject future dates', () => {
      const futureDate = new Date()
      futureDate.setFullYear(futureDate.getFullYear() + 1)
      const dateStr = futureDate.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('future')
    })

    it('should reject users under 18 years old', () => {
      // Calculate date 17 years ago
      const seventeenYearsAgo = new Date()
      seventeenYearsAgo.setFullYear(seventeenYearsAgo.getFullYear() - 17)
      const dateStr = seventeenYearsAgo.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('at least 18 years old')
    })

    it('should accept exactly 18 years old', () => {
      const eighteenYearsAgo = new Date()
      eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18)
      eighteenYearsAgo.setMonth(0, 1) // January 1st
      const dateStr = eighteenYearsAgo.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(true)
    })

    it('should reject empty date', () => {
      const result = validateDateOfBirth('')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('required')
    })

    it('should reject invalid date format', () => {
      const result = validateDateOfBirth('invalid-date')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Invalid date format')
    })

    it('should accept very old dates (e.g., 100 years ago)', () => {
      const oldDate = new Date()
      oldDate.setFullYear(oldDate.getFullYear() - 100)
      const dateStr = oldDate.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(true)
    })

    it('should reject dates older than 150 years', () => {
      const veryOldDate = new Date()
      veryOldDate.setFullYear(veryOldDate.getFullYear() - 151)
      const dateStr = veryOldDate.toISOString().split('T')[0]

      const result = validateDateOfBirth(dateStr)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Invalid date of birth')
    })
  })

  describe('calculateAge', () => {
    it('should calculate age correctly', () => {
      const birthDate = new Date(2000, 0, 1) // Jan 1, 2000
      const referenceDate = new Date(2020, 0, 1) // Jan 1, 2020

      expect(calculateAge(birthDate, referenceDate)).toBe(20)
    })

    it('should account for birthday not yet occurred this year', () => {
      const birthDate = new Date(2000, 11, 31) // Dec 31, 2000
      const referenceDate = new Date(2020, 0, 1) // Jan 1, 2020 (before birthday)

      expect(calculateAge(birthDate, referenceDate)).toBe(19)
    })
  })
})

describe('VAL-206: Card Number Validation', () => {
  describe('validateCardNumber', () => {
    it('should validate correct Visa card number', () => {
      const result = validateCardNumber('4111111111111111')
      expect(result.isValid).toBe(true)
      expect(result.cardType).toBe('visa')
      expect(result.error).toBeUndefined()
    })

    it('should validate correct Mastercard number', () => {
      const result = validateCardNumber('5555555555554444')
      expect(result.isValid).toBe(true)
      expect(result.cardType).toBe('mastercard')
    })

    it('should validate correct Amex number', () => {
      const result = validateCardNumber('378282246310005')
      expect(result.isValid).toBe(true)
      expect(result.cardType).toBe('amex')
    })

    it('should reject invalid card number (fails Luhn check)', () => {
      const result = validateCardNumber('4111111111111112')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('checksum validation')
    })

    it('should reject card number with letters', () => {
      const result = validateCardNumber('4111-1111-1111-111a')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('only digits')
    })

    it('should reject card number that is too short', () => {
      const result = validateCardNumber('411111111111')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('between 13 and 19 digits')
    })

    it('should reject card number that is too long', () => {
      const result = validateCardNumber('41111111111111111111')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('between 13 and 19 digits')
    })

    it('should reject empty card number', () => {
      const result = validateCardNumber('')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('required')
    })

    it('should accept card numbers with spaces and dashes', () => {
      const result1 = validateCardNumber('4111 1111 1111 1111')
      const result2 = validateCardNumber('4111-1111-1111-1111')
      
      expect(result1.isValid).toBe(true)
      expect(result2.isValid).toBe(true)
    })

    it('should validate Discover card number', () => {
      const result = validateCardNumber('6011111111111117')
      expect(result.isValid).toBe(true)
      expect(result.cardType).toBe('discover')
    })
  })
})

describe('VAL-208: Weak Password Requirements', () => {
  describe('validatePassword', () => {
    it('should accept strong password with all requirements', () => {
      const result = validatePassword('SecurePass123!')
      expect(result.isValid).toBe(true)
      expect(result.error).toBeUndefined()
    })

    it('should reject password shorter than 8 characters', () => {
      const result = validatePassword('Short1!')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('at least 8 characters')
    })

    it('should reject password without uppercase letter', () => {
      const result = validatePassword('securepass123!')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('uppercase letter')
    })

    it('should reject password without lowercase letter', () => {
      const result = validatePassword('SECUREPASS123!')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('lowercase letter')
    })

    it('should reject password without number', () => {
      const result = validatePassword('SecurePass!')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('number')
    })

    it('should reject password without special character', () => {
      const result = validatePassword('SecurePass123')
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('special character')
    })


    it('should accept various strong passwords', () => {
      const strongPasswords = [
        'MyP@ssw0rd!',
        'Tr0ub4dor&3',
        'C0mpl3x!Pass',
        'Str0ng#Pass99',
      ]

      for (const password of strongPasswords) {
        const result = validatePassword(password)
        expect(result.isValid).toBe(true)
      }
    })
  })
})

