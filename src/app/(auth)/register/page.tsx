import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/auth-form";
import { safeNext } from "@/lib/safe-next";
import { enabledProviders } from "@/server/auth";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  return <RegisterForm next={safeNext(next)} providers={enabledProviders} />;
}
