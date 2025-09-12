/**
 * Hash a password using a simplified algorithm
 * This is a simple implementation for demonstration purposes.
 * In a real application, use a proper hashing library like bcrypt.
 * 
 * @param password Plain text password
 * @returns Hashed password
 */
export function hashPassword(password: string): string {
  if (!password || password.trim() === '') {
    return '';
  }
  
  // Simple hash function (this is NOT secure - use only for demonstration)
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  // Add a salt and make it a hex string
  const salt = 'study-buddy-salt';
  const combined = `${hash}${salt}${password.length}`;
  
  // Convert to hex-like format
  let hexHash = '';
  for (let i = 0; i < combined.length; i++) {
    hexHash += combined.charCodeAt(i).toString(16);
  }
  
  return hexHash;
}

/**
 * Verify a password against a hashed password
 * 
 * @param plainPassword Plain text password to verify
 * @param hashedPassword Stored hashed password
 * @returns Whether the password matches
 */
export function verifyPassword(plainPassword: string, hashedPassword: string): boolean {
  if (!plainPassword || !hashedPassword) {
    return false;
  }
  
  // Hash the plain password with the same algorithm
  const hashedInput = hashPassword(plainPassword);
  
  // Compare the hashes
  return hashedInput === hashedPassword;
}