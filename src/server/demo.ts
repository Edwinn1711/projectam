/** Akun yang dibuat seeder. Password-nya memang publik, karena tertulis di README. */
export const DEMO_PASSWORD = "Password123!";

export const DEMO_USERS = [
  { id: "seed-admin", name: "Rani Pratama", email: "admin@projectam.com", role: "ADMIN" },
  { id: "seed-member1", name: "Budi Santoso", email: "member1@projectam.com", role: "MEMBER" },
  { id: "seed-member2", name: "Sari Wulandari", email: "member2@projectam.com", role: "MEMBER" },
] as const;

export type DemoAccount = { label: string; hint: string; email: string; password: string };

/**
 * Akun untuk tombol demo di halaman login. Kosong kecuali DEMO_LOGIN="true",
 * supaya tombolnya tidak ikut tampil di aplikasi yang dipakai sungguhan.
 */
export function demoAccounts(): DemoAccount[] {
  if (process.env.DEMO_LOGIN !== "true") return [];
  const [admin, member] = DEMO_USERS;
  return [
    { label: "Admin", hint: "Sees every project", email: admin.email, password: DEMO_PASSWORD },
    { label: "Member", hint: "Sees own projects", email: member.email, password: DEMO_PASSWORD },
  ];
}
