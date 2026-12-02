export const PASSWORD_REQUIREMENTS =
  "Use 12–128 characters, including lowercase, uppercase, a number, and a symbol.";

export function passwordPolicyError(password: string): string | null {
  if (password.length < 12 || password.length > 128) return PASSWORD_REQUIREMENTS;
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return PASSWORD_REQUIREMENTS;
  }
  return null;
}
