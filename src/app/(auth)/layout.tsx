import { redirect } from "next/navigation";
import { AuthScene } from "@/components/auth/auth-scene";
import { getCurrentUser } from "@/server/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  return <AuthScene>{children}</AuthScene>;
}
