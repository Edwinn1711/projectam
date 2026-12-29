import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@/lib/schemas";
import type { Person } from "@/lib/types";
import { auth } from "./auth";
import { unauthorized } from "./errors";
import type { Actor } from "./permissions";

export type CurrentUser = Actor & Person;

/** Membaca sesi dari database. cache() mencegah query ganda dalam satu render. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email, image, role } = session.user;
  return { id, name, email, image: image ?? null, role: role as Role };
});

/** Untuk endpoint: 401 jika sesi tidak valid. */
export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

/** Untuk halaman: arahkan ke /login jika sesi tidak valid. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
