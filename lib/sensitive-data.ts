import bcrypt from "bcryptjs";

/**
 * Sensitive Data Protection Module
 * 
 * Provides centralized utilities for handling PII (Personally Identifiable Information)
 * and other sensitive data to ensure consistent security practices across the application.
 */

// Default bcrypt salt rounds for sensitive data hashing
const SALT_ROUNDS = 10;

/**
 * List of sensitive fields that should never be returned to clients
 */
export const SENSITIVE_FIELDS = [
  "password",
  "ssn",
  "creditCardNumber",
  "bankAccountNumber",
  "routingNumber",
] as const;

export type SensitiveField = (typeof SENSITIVE_FIELDS)[number];

/**
 * Hash sensitive data using bcrypt (one-way hashing)
 * 
 * Use this for data that:
 * - Should not be retrievable in plaintext
 * - Only needs verification (not decryption)
 * - Requires maximum security (e.g., SSN, passwords)
 * 
 * @param data - The sensitive data to hash (plaintext)
 * @param saltRounds - Number of bcrypt salt rounds (default: 10)
 * @returns Promise resolving to the hashed string
 * 
 * @example
 * ```typescript
 * const hashedSsn = await hashSensitiveData(userInput.ssn);
 * await db.insert(users).values({ ssn: hashedSsn });
 * ```
 */
export async function hashSensitiveData(
  data: string,
  saltRounds: number = SALT_ROUNDS
): Promise<string> {
  if (!data || data.trim().length === 0) {
    throw new Error("Cannot hash empty or whitespace-only string");
  }

  return bcrypt.hash(data, saltRounds);
}

/**
 * Verify sensitive data against a stored hash
 * 
 * Use this to verify user-provided data matches the stored hash.
 * 
 * @param plaintext - The plaintext data to verify
 * @param hash - The stored hash to compare against
 * @returns Promise resolving to true if match, false otherwise
 * 
 * @example
 * ```typescript
 * const isValid = await verifySensitiveData(userInput.ssn, storedHashedSsn);
 * if (!isValid) {
 *   throw new Error("Invalid SSN");
 * }
 * ```
 */
export async function verifySensitiveData(
  plaintext: string,
  hash: string
): Promise<boolean> {
  if (!plaintext || !hash) {
    return false;
  }

  return bcrypt.compare(plaintext, hash);
}

/**
 * Sanitize user data by removing sensitive fields
 * 
 * Returns a new object with all sensitive fields removed.
 * Use this when returning user data to clients (API responses).
 * 
 * @param userData - The user data object (from database)
 * @returns A new object with sensitive fields removed
 * 
 * @example
 * ```typescript
 * const user = await db.select().from(users).where(eq(users.id, userId)).get();
 * const safeUser = sanitizeUserData(user);
 * return { user: safeUser };
 * ```
 */
export function sanitizeUserData<T extends Record<string, unknown>>(
  userData: T
): Omit<T, SensitiveField> {
  const sanitized = { ...userData };

  for (const field of SENSITIVE_FIELDS) {
    delete sanitized[field];
  }

  return sanitized as Omit<T, SensitiveField>;
}

/**
 * Check if a field is considered sensitive
 * 
 * @param fieldName - The field name to check
 * @returns true if the field is sensitive, false otherwise
 */
export function isSensitiveField(fieldName: string): fieldName is SensitiveField {
  return SENSITIVE_FIELDS.includes(fieldName as SensitiveField);
}

/**
 * Hash multiple sensitive data fields in parallel
 * 
 * Useful when processing multiple sensitive fields at once (e.g., during user registration).
 * 
 * @param dataMap - Object mapping field names to plaintext values
 * @param saltRounds - Number of bcrypt salt rounds (default: 10)
 * @returns Promise resolving to object with same keys but hashed values
 * 
 * @example
 * ```typescript
 * const hashed = await hashMultipleFields({
 *   ssn: input.ssn,
 *   creditCard: input.creditCard,
 * });
 * ```
 */
export async function hashMultipleFields<T extends Record<string, string>>(
  dataMap: T,
  saltRounds: number = SALT_ROUNDS
): Promise<Record<keyof T, string>> {
  const entries = await Promise.all(
    Object.entries(dataMap).map(async ([key, value]) => [
      key,
      await hashSensitiveData(value, saltRounds),
    ])
  );

  return Object.fromEntries(entries) as Record<keyof T, string>;
}

