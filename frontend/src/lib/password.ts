// Same rules as the server. The server decides; this only gives an early, friendly message.
export function passwordProblem(password: string): string | null {
  if (password.length < 10) return "Use at least 10 characters.";
  if (new TextEncoder().encode(password).length > 72) return "The password is too long (72 bytes at most).";
  if (!/[A-Za-z]/.test(password)) return "Include at least one letter.";
  if (!/\d/.test(password)) return "Include at least one number.";
  return null;
}