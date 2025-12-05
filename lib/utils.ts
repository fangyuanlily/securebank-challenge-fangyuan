/**
 * Utility functions for data formatting and masking
 * 
 * Note: These functions are for UI display purposes only.
 * All sensitive data should be hashed using functions from lib/sensitive-data.ts
 */

/**
 * Check if a string is a bcrypt hash
 */
function isBcryptHash(value: string): boolean {
  return value.startsWith("$2a$") || value.startsWith("$2b$") || value.startsWith("$2y$");
}

/**
 * Mask SSN for display purposes
 * Formats: XXX-XX-1234 (shows only last 4 digits)
 * Note: This is for UI display only. The actual SSN stored in DB is hashed.
 * @param ssn SSN string (9 digits) or hashed SSN
 * @returns Masked SSN string
 */
export function maskSsn(ssn: string | null | undefined): string {
  if (!ssn) return "XXX-XX-XXXX";
  
  // If it's a hashed SSN, we can't mask it meaningfully
  if (isBcryptHash(ssn)) {
    return "XXX-XX-XXXX";
  }
  
  // Remove dashes if present
  const digits = ssn.replace(/-/g, "");
  
  // If already masked or not a valid SSN format, return as is
  if (digits.length !== 9 || !/^\d+$/.test(digits)) {
    return ssn;
  }
  
  // Format as XXX-XX-1234
  return `XXX-XX-${digits.slice(-4)}`;
}

/**
 * Format SSN with dashes (if not already formatted)
 * @param ssn SSN string
 * @returns Formatted SSN string (XXX-XX-XXXX)
 */
export function formatSsn(ssn: string): string {
  if (!ssn) return "";
  
  // Remove any existing dashes
  const digits = ssn.replace(/-/g, "");
  
  // Format as XXX-XX-XXXX
  if (digits.length === 9) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
  }
  
  return ssn;
}

/**
 * Mask credit card number for display
 * Formats: ****-****-****-1234 (shows only last 4 digits)
 * @param cardNumber Card number string or hashed value
 * @returns Masked card number string
 */
export function maskCardNumber(cardNumber: string | null | undefined): string {
  if (!cardNumber) return "****-****-****-****";
  
  // If it's a hashed value, return generic mask
  if (isBcryptHash(cardNumber)) {
    return "****-****-****-****";
  }
  
  // Remove spaces and dashes
  const digits = cardNumber.replace(/[\s-]/g, "");
  
  // If not a valid card number format, return as is
  if (digits.length < 13 || digits.length > 19 || !/^\d+$/.test(digits)) {
    return cardNumber;
  }
  
  // Format as ****-****-****-1234
  return `****-****-****-${digits.slice(-4)}`;
}

/**
 * Mask phone number for display
 * Formats: (***) ***-1234 (shows only last 4 digits)
 * @param phoneNumber Phone number string
 * @returns Masked phone number string
 */
export function maskPhoneNumber(phoneNumber: string | null | undefined): string {
  if (!phoneNumber) return "(***) ***-****";
  
  // Remove common formatting characters
  const digits = phoneNumber.replace(/[\s()-]/g, "");
  
  // If not a valid phone number, return as is
  if (digits.length < 10 || !/^\d+$/.test(digits)) {
    return phoneNumber;
  }
  
  // Format as (***) ***-1234 (US format)
  const last4 = digits.slice(-4);
  return `(***) ***-${last4}`;
}

