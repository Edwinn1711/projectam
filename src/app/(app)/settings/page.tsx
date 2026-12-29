import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { PageHeader } from "@/components/page-header";
import { PasswordForm, ProfileForm, ThemeForm } from "@/components/settings-forms";
import { THEME_COOKIE } from "@/lib/preferences";
import { auth } from "@/server/auth";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

const PROVIDER_LABEL: Record<string, string> = { google: "Google", github: "GitHub" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [accounts, store] = await Promise.all([
    auth.api.listUserAccounts({ headers: await headers() }),
    cookies(),
  ]);
  const hasPassword = accounts.some((account) => account.providerId === "credential");
  const providers = accounts.map((account) => PROVIDER_LABEL[account.providerId]).filter(Boolean);

  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader title="Settings" />
      <section className="panel p-5">
        <h2 className="mb-4 text-lg font-semibold">Profile</h2>
        <ProfileForm name={user.name} email={user.email} />
      </section>
      <section className="panel p-5">
        <h2 className="mb-4 text-lg font-semibold">Password</h2>
        {hasPassword ? (
          <PasswordForm />
        ) : (
          <p className="text-sm text-muted-foreground">
            You sign in with {providers.join(" and ")}, so this account has no password.
          </p>
        )}
      </section>
      <section className="panel p-5">
        <h2 className="mb-4 text-lg font-semibold">Theme</h2>
        <ThemeForm theme={store.get(THEME_COOKIE)?.value === "dark" ? "dark" : "light"} />
      </section>
    </div>
  );
}
