/**
 * Validation utilities for form inputs
 * Centralized validation logic to ensure consistency between frontend and backend
 */

/**
 * Common weak passwords that should be rejected
 */
const COMMON_PASSWORDS = [
  "password",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty",
  "qwerty123",
  "abc123",
  "password1",
  "Password1",
  "password123",
  "admin",
  "letmein",
  "welcome",
  "monkey",
  "1234567",
  "123456",
  "12345",
  "1234",
] as const;

/**
 * Minimum age required for account creation (banking compliance)
 */
const MIN_AGE = 18;

/**
 * Validate date of birth for banking/KYC requirements
 * 
 * Requirements:
 * 1. Must be a valid date
 * 2. Cannot be in the future
 * 3. User must be at least 18 years old
 * 
 * @param dateOfBirth - Date string in YYYY-MM-DD format
 * @returns Object with isValid boolean and error message if invalid
 * 
 * @example
 * ```typescript
 * const result = validateDateOfBirth("2000-01-01");
 * if (!result.isValid) {
 *   throw new Error(result.error);
 * }
 * ```
 */
export function validateDateOfBirth(dateOfBirth: string): { isValid: boolean; error?: string } {
  // Check if date is provided
  if (!dateOfBirth || dateOfBirth.trim() === "") {
    return { isValid: false, error: "Date of birth is required" };
  }

  // Parse the date
  const birthDate = new Date(dateOfBirth);
  const today = new Date();
  
  // Check if date is valid
  if (isNaN(birthDate.getTime())) {
    return { isValid: false, error: "Invalid date format" };
  }

  // Check if date is in the future
  if (birthDate > today) {
    return { isValid: false, error: "Date of birth cannot be in the future" };
  }

  // Calculate age
  const age = calculateAge(birthDate, today);

  // Check minimum age requirement
  if (age < MIN_AGE) {
    return { 
      isValid: false, 
      error: `You must be at least ${MIN_AGE} years old to create an account` 
    };
  }

  // Additional check: ensure date is not too old (reasonable limit: 150 years)
  const maxAge = 150;
  if (age > maxAge) {
    return { isValid: false, error: "Invalid date of birth" };
  }

  return { isValid: true };
}

/**
 * Calculate age from birth date
 * 
 * @param birthDate - Date of birth
 * @param referenceDate - Reference date (defaults to today)
 * @returns Age in years
 */
export function calculateAge(birthDate: Date, referenceDate: Date = new Date()): number {
  let age = referenceDate.getFullYear() - birthDate.getFullYear();
  const monthDiff = referenceDate.getMonth() - birthDate.getMonth();
  
  // Adjust age if birthday hasn't occurred yet this year
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
}

/**
 * Format date string for display
 * 
 * @param dateString - Date string in YYYY-MM-DD format
 * @returns Formatted date string
 */
export function formatDateOfBirth(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Get maximum date for date input (today's date)
 * Used to restrict date picker to past dates only
 * 
 * @returns Date string in YYYY-MM-DD format for max attribute
 */
export function getMaxDateOfBirth(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Password validation result
 */
export interface PasswordValidationResult {
  isValid: boolean;
  error?: string;
  requirements?: {
    length: boolean;
    hasUpperCase: boolean;
    hasLowerCase: boolean;
    hasNumber: boolean;
    hasSpecialChar: boolean;
    notCommon: boolean;
  };
}

/**
 * Validate password strength and complexity
 * 
 * Requirements for banking/security compliance:
 * 1. At least 8 characters long
 * 2. At least one uppercase letter (A-Z)
 * 3. At least one lowercase letter (a-z)
 * 4. At least one number (0-9)
 * 5. At least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)
 * 6. Not a common/weak password
 * 
 * @param password - The password to validate
 * @param returnRequirements - If true, returns detailed requirement status
 * @returns Validation result with error message if invalid
 * 
 * @example
 * ```typescript
 * const result = validatePassword("MyP@ssw0rd");
 * if (!result.isValid) {
 *   console.error(result.error);
 * }
 * ```
 */
export function validatePassword(
  password: string,
  returnRequirements: boolean = false
): PasswordValidationResult {
  // Check if password is provided
  if (!password || password.trim() === "") {
    return { isValid: false, error: "Password is required" };
  }

  const requirements = {
    length: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password),
    notCommon: !(COMMON_PASSWORDS as readonly string[]).includes(password.toLowerCase()),
  };

  // Check minimum length
  if (!requirements.length) {
    return {
      isValid: false,
      error: "Password must be at least 8 characters long",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  // Check for uppercase letter
  if (!requirements.hasUpperCase) {
    return {
      isValid: false,
      error: "Password must contain at least one uppercase letter (A-Z)",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  // Check for lowercase letter
  if (!requirements.hasLowerCase) {
    return {
      isValid: false,
      error: "Password must contain at least one lowercase letter (a-z)",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  // Check for number
  if (!requirements.hasNumber) {
    return {
      isValid: false,
      error: "Password must contain at least one number (0-9)",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  // Check for special character
  if (!requirements.hasSpecialChar) {
    return {
      isValid: false,
      error: "Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  // Check against common passwords
  if (!requirements.notCommon) {
    return {
      isValid: false,
      error: "Password is too common or easily guessable. Please choose a stronger password.",
      requirements: returnRequirements ? requirements : undefined,
    };
  }

  return {
    isValid: true,
    requirements: returnRequirements ? requirements : undefined,
  };
}

/**
 * Card number validation result
 */
export interface CardNumberValidationResult {
  isValid: boolean;
  error?: string;
  cardType?: "visa" | "mastercard" | "amex" | "discover" | "unknown";
}

/**
 * Validate credit/debit card number using Luhn algorithm
 * 
 * Requirements:
 * 1. Must contain only digits
 * 2. Must pass Luhn algorithm check (checksum validation)
 * 3. Must match supported card type format (Visa, Mastercard, Amex, Discover)
 * 
 * Supported card types:
 * - Visa: Starts with 4, 16 digits
 * - Mastercard: Starts with 51-55, 16 digits
 * - Amex: Starts with 34 or 37, 15 digits
 * - Discover: Starts with 6011, 622126-622925, 624000-626999, 628200-628899, 64, 65, 16 digits
 * 
 * @param cardNumber - The card number to validate (can include spaces/dashes)
 * @returns Validation result with error message if invalid, and card type if valid
 * 
 * @example
 * ```typescript
 * const result = validateCardNumber("4532015112830366");
 * if (!result.isValid) {
 *   console.error(result.error);
 * }
 * ```
 */
export function validateCardNumber(cardNumber: string): CardNumberValidationResult {
  // Check if card number is provided
  if (!cardNumber || cardNumber.trim() === "") {
    return { isValid: false, error: "Card number is required" };
  }

  // Remove spaces and dashes for processing
  const digitsOnly = cardNumber.replace(/[\s-]/g, "");

  // Check if contains only digits
  if (!/^\d+$/.test(digitsOnly)) {
    return { isValid: false, error: "Card number must contain only digits" };
  }

  // Check length (should be 13-19 digits, but we'll validate specific card types)
  const length = digitsOnly.length;
  if (length < 13 || length > 19) {
    return { isValid: false, error: "Card number must be between 13 and 19 digits" };
  }

  // Detect card type
  const cardType = detectCardType(digitsOnly);
  
  // Validate card type-specific length requirements
  if (cardType === "amex" && length !== 15) {
    return { isValid: false, error: "American Express card number must be 15 digits" };
  }
  if (cardType !== "amex" && cardType !== "unknown" && length !== 16) {
    return { isValid: false, error: "Card number must be 16 digits" };
  }

  // Validate using Luhn algorithm
  if (!luhnCheck(digitsOnly)) {
    return { isValid: false, error: "Invalid card number (failed checksum validation)" };
  }

  // Check if card type is unknown (should have been detected)
  if (cardType === "unknown") {
    return { isValid: false, error: "Unsupported card type or invalid card number format" };
  }

  return {
    isValid: true,
    cardType,
  };
}

/**
 * Detect card type based on card number prefix
 * 
 * @param cardNumber - Card number with only digits
 * @returns Detected card type or "unknown"
 */
function detectCardType(cardNumber: string): "visa" | "mastercard" | "amex" | "discover" | "unknown" {
  const firstDigit = cardNumber[0];
  const firstTwo = cardNumber.substring(0, 2);
  const firstFour = cardNumber.substring(0, 4);
  const firstSix = parseInt(cardNumber.substring(0, 6), 10);

  // Visa: starts with 4
  if (firstDigit === "4") {
    return "visa";
  }

  // Mastercard: starts with 51-55
  const firstTwoNum = parseInt(firstTwo, 10);
  if (firstTwoNum >= 51 && firstTwoNum <= 55) {
    return "mastercard";
  }

  // American Express: starts with 34 or 37
  if (firstTwo === "34" || firstTwo === "37") {
    return "amex";
  }

  // Discover: multiple patterns
  // 6011
  if (firstFour === "6011") {
    return "discover";
  }

  // 622126-622925 (14 digits range, but we check first 6)
  if (firstSix >= 622126 && firstSix <= 622925) {
    return "discover";
  }

  // 624000-626999
  if (firstSix >= 624000 && firstSix <= 626999) {
    return "discover";
  }

  // 628200-628899
  if (firstSix >= 628200 && firstSix <= 628899) {
    return "discover";
  }

  // 64 or 65 (2 digits)
  if (firstTwo === "64" || firstTwo === "65") {
    return "discover";
  }

  return "unknown";
}

/**
 * Validate card number using Luhn algorithm (checksum validation)
 * 
 * Luhn algorithm steps:
 * 1. Starting from the rightmost digit, double every second digit
 * 2. If doubling results in a two-digit number, subtract 9
 * 3. Sum all digits
 * 4. If sum is divisible by 10, the number is valid
 * 
 * @param cardNumber - Card number with only digits
 * @returns True if card number passes Luhn check, false otherwise
 */
function luhnCheck(cardNumber: string): boolean {
  let sum = 0;
  let isEven = false;

  // Process from right to left
  for (let i = cardNumber.length - 1; i >= 0; i--) {
    let digit = parseInt(cardNumber[i], 10);

    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isEven = !isEven;
  }

  return sum % 10 === 0;
}

/**
 * Email validation result
 */
export interface EmailValidationResult {
  isValid: boolean;
  error?: string;
  warning?: string;
  normalizedEmail?: string;
}

/**
 * Common TLD typo corrections
 */
const TLD_TYPO_CORRECTIONS: Record<string, string> = {
  ".con": ".com",
  ".c0m": ".com",
  ".co": ".com",
  ".com.": ".com",
  ".net.": ".net",
  ".org.": ".org",
  ".edu.": ".edu",
  ".gov.": ".gov",
};

/**
 * Validate email address format and detect common typos
 * 
 * Requirements:
 * 1. Must be a valid email format
 * 2. Must have a valid TLD (top-level domain)
 * 3. Detects common typos in TLD (e.g., .con instead of .com)
 * 4. Handles lowercase conversion warnings
 * 
 * @param email - The email address to validate
 * @returns Validation result with error/warning messages if any
 * 
 * @example
 * ```typescript
 * const result = validateEmail("test@example.com");
 * if (!result.isValid) {
 *   console.error(result.error);
 * }
 * ```
 */
export function validateEmail(email: string): EmailValidationResult {
  // Check if email is provided
  if (!email || email.trim() === "") {
    return { isValid: false, error: "Email is required" };
  }

  // Trim whitespace
  const trimmedEmail = email.trim();

  // Check for lowercase conversion warning
  const originalEmail = trimmedEmail;
  const normalizedEmail = trimmedEmail.toLowerCase();
  const wasLowercased = originalEmail !== normalizedEmail;

  // Check basic email format (RFC 5322 simplified)
  // More strict than simple regex - ensures proper structure
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedEmail)) {
    return { isValid: false, error: "Invalid email format" };
  }

  // Split email into local and domain parts
  const [localPart, domain] = normalizedEmail.split("@");

  // Validate local part (before @)
  if (!localPart || localPart.length === 0 || localPart.length > 64) {
    return { isValid: false, error: "Invalid email address (local part is invalid)" };
  }

  // Validate domain part (after @)
  if (!domain || domain.length === 0 || domain.length > 255) {
    return { isValid: false, error: "Invalid email address (domain is invalid)" };
  }

  // Check for TLD (top-level domain) - must have at least one dot
  if (!domain.includes(".")) {
    return { isValid: false, error: "Invalid email address (missing domain extension)" };
  }

  // Extract TLD (everything after the last dot)
  const tld = "." + domain.split(".").pop()?.toLowerCase();

  // Check for common TLD typos
  if (tld && TLD_TYPO_CORRECTIONS[tld]) {
    const suggestedTld = TLD_TYPO_CORRECTIONS[tld];
    const correctedDomain = domain.slice(0, -tld.length) + suggestedTld;
    const correctedEmail = `${localPart}@${correctedDomain}`;
    
    return {
      isValid: false,
      error: `Invalid email domain. Did you mean "${correctedEmail}"?`,
    };
  }

  // Validate TLD format (must be 2-63 characters, only letters)
  const tldOnly = tld.slice(1); // Remove leading dot
  if (!/^[a-z]{2,63}$/i.test(tldOnly)) {
    return { isValid: false, error: "Invalid email domain extension" };
  }

  // Check for consecutive dots
  if (normalizedEmail.includes("..")) {
    return { isValid: false, error: "Invalid email format (consecutive dots)" };
  }

  // Check for leading/trailing dots
  if (localPart.startsWith(".") || localPart.endsWith(".")) {
    return { isValid: false, error: "Invalid email format (dot at start or end of local part)" };
  }

  // Build result
  const result: EmailValidationResult = {
    isValid: true,
    normalizedEmail,
  };

  // Add warning if email was lowercased
  if (wasLowercased) {
    result.warning = `Email will be stored in lowercase: ${normalizedEmail}`;
  }

  return result;
}


