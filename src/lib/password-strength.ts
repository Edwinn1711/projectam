const LEVELS = ["Too short", "Weak", "Fair", "Good", "Strong"] as const;
const COMMON = /password|qwerty|abcdef|letmein|welcome|admin|1234|(.)\1{2}/i;

export type PasswordStrength = { score: 0 | 1 | 2 | 3 | 4; label: (typeof LEVELS)[number]; tip: string };

/**
 * Perkiraan kasar untuk membantu pengguna saat mengetik, bukan aturan.
 * Yang diwajibkan server hanya panjang minimalnya. `personal` berisi nama dan email.
 */
export function passwordStrength(password: string, personal: string[] = []): PasswordStrength {
  const result = (score: PasswordStrength["score"], tip: string) => ({ score, label: LEVELS[score], tip });
  if (password.length < 8) return result(0, "Use at least 8 characters");

  const lower = password.toLowerCase();
  const parts = personal.flatMap((text) => text.toLowerCase().split(/[^a-z0-9]+/));
  if (parts.some((part) => part.length >= 4 && lower.includes(part))) {
    return result(1, "Leave out your name and email");
  }
  if (COMMON.test(password)) return result(1, "Avoid common words and patterns");

  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((kind) => kind.test(password)).length;
  const points = (password.length >= 12 ? 1 : 0) + (password.length >= 16 ? 1 : 0) + (kinds >= 3 ? 1 : 0);
  if (points === 0) return result(2, "Make it longer or mix in numbers");
  if (points === 1) return result(3, "A few more characters make it strong");
  return result(4, "Hard to guess");
}
