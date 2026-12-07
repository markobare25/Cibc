/**
 * Utility functions for user formatting
 */

/**
 * Formats a user's full name to display their first name followed by their second name initial.
 * Formatted as "Firstname S." (e.g., "Mark O.").
 * Falls back gracefully to parsed email initials if fullName is not yet set.
 */
export function formatUserDisplayName(fullName?: string, email?: string): string {
  if (fullName && fullName.trim()) {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const firstName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
      const secondInitial = parts[1].charAt(0).toUpperCase();
      return `${firstName} ${secondInitial}.`;
    } else if (parts.length === 1 && parts[0]) {
      return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    }
  }

  if (email && email.trim()) {
    const local = email.split('@')[0];
    const parts = local.split(/[._-]/).filter(Boolean);
    if (parts.length >= 2) {
      const firstName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
      const secondInitial = parts[1].charAt(0).toUpperCase();
      return `${firstName} ${secondInitial}.`;
    }
    return local.charAt(0).toUpperCase() + local.slice(1);
  }

  return 'Mark O.';
}

/**
 * Masks an email address to display the first 2 characters and the last 1 character of the username,
 * formatted as "e.g. Ma*****2@gmail.com".
 */
export function maskEmail(email?: string): string {
  if (!email || !email.trim() || !email.includes('@')) {
    return 'Ma*****2@gmail.com';
  }

  const [rawLocal, ...domainParts] = email.trim().split('@');
  const domain = domainParts.join('@') || 'gmail.com';

  if (!rawLocal) {
    return `Ma*****2@${domain}`;
  }

  // Capitalize first character to match formatted style (e.g. "Ma*****2@gmail.com")
  const local = rawLocal.charAt(0).toUpperCase() + rawLocal.slice(1);

  if (local.length === 1) {
    return `${local}*****${local}@${domain}`;
  }

  if (local.length === 2) {
    return `${local.charAt(0)}${local.charAt(1)}*****${local.charAt(1)}@${domain}`;
  }

  const firstTwo = local.slice(0, 2);
  const lastChar = local.slice(-1);

  return `${firstTwo}*****${lastChar}@${domain}`;
}
