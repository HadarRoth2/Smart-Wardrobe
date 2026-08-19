/**
 * Form Validation Utilities for authentication screens
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export interface PasswordValidationResult extends ValidationResult {
  strength: 'weak' | 'medium' | 'strong';
}

/**
 * Validates format of email using standard regular expression.
 */
export function validateEmail(email: string): ValidationResult {
  if (!email || email.trim() === '') {
    return { isValid: false, error: 'Email address is required' };
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address (e.g. name@example.com)' };
  }
  
  return { isValid: true };
}

/**
 * Validates password complexity:
 * - Must be at least 6 characters.
 * - Strength:
 *   - Weak: < 6 characters OR only numbers/only letters
 *   - Medium: >= 6 characters AND contains both letters and numbers
 *   - Strong: >= 8 characters AND contains letters, numbers, and at least one special character
 */
export function validatePassword(password: string): PasswordValidationResult {
  if (!password || password === '') {
    return { isValid: false, error: 'Password is required', strength: 'weak' };
  }
  
  if (password.length < 6) {
    return { 
      isValid: false, 
      error: 'Password must be at least 6 characters long', 
      strength: 'weak' 
    };
  }

  const hasLetters = /[a-zA-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);

  if (!hasLetters || !hasNumbers) {
    return { 
      isValid: false, 
      error: 'Password must include both letters and numbers', 
      strength: 'weak' 
    };
  }

  // Evaluate Strength
  if (password.length >= 8 && hasSpecial) {
    return { isValid: true, strength: 'strong' };
  }

  return { isValid: true, strength: 'medium' };
}

/**
 * Validates that confirm password matches primary password.
 */
export function validateConfirmPassword(password: string, confirmPassword: string): ValidationResult {
  if (!confirmPassword || confirmPassword === '') {
    return { isValid: false, error: 'Please confirm your password' };
  }
  
  if (password !== confirmPassword) {
    return { isValid: false, error: 'Passwords do not match' };
  }
  
  return { isValid: true };
}
