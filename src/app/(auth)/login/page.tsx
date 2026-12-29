import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/auth-form";
import { safeNext } from "@/lib/safe-next";
import { enabledProviders } from "@/server/auth";
import { demoAccounts } from "@/server/demo";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <LoginForm
      next={safeNext(next)}
      providers={enabledProviders}
      demoAccounts={demoAccounts()}
      oauthError={typeof error === "string" ? error : undefined}
    />
  );
}
