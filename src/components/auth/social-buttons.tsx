"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export type Providers = { google: boolean; github: boolean };

const PROVIDERS = [
  { id: "google", label: "Google", Icon: GoogleIcon },
  { id: "github", label: "GitHub", Icon: GitHubIcon },
] as const;

export function SocialButtons({
  next,
  providers,
  onStart,
}: {
  next: string;
  providers: Providers;
  onStart: () => void;
}) {
  const [pending, setPending] = useState<keyof Providers>();

  useEffect(() => {
    // Tombol Back dari halaman provider memulihkan halaman ini apa adanya, termasuk tombol yang mati.
    const reset = (event: PageTransitionEvent) => event.persisted && setPending(undefined);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function signIn(provider: keyof Providers) {
    setPending(provider);
    onStart();
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: next,
      errorCallbackURL: "/login",
    });
    if (error) setPending(undefined);
  }

  const missing = PROVIDERS.filter(({ id }) => !providers[id]).map(({ label }) => label);

  return (
    <div className="mt-6">
      <div className="grid grid-cols-2 gap-2.5">
        {PROVIDERS.map(({ id, label, Icon }) => (
          <Button
            key={id}
            variant="outline"
            className="h-11 rounded-xl"
            disabled={!providers[id] || pending !== undefined}
            onClick={() => signIn(id)}
          >
            {pending === id ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Icon />}
            {label}
          </Button>
        ))}
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {missing.join(" and ")} sign-in is off until a client ID and secret are set in .env.
        </p>
      )}
      <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or use your email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5Z" />
        <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.7l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5Z" />
        <path fill="#FBBC05" d="M5.6 14.3a6.9 6.9 0 0 1 0-4.5v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-2.9Z" />
        <path fill="#EA4335" d="M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3c.9-2.7 3.4-4.7 6.4-4.7Z" />
      </svg>
  );
}

function GitHubIcon() {
  return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .8a11.3 11.3 0 0 0-3.6 22c.6.1.8-.2.8-.5v-2c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.7 1.2 3.3.9.1-.7.4-1.2.7-1.5-2.5-.3-5.2-1.3-5.2-5.6 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3 0 0 1-.3 3.1 1.2a10.8 10.8 0 0 1 5.7 0c2.1-1.5 3.1-1.2 3.1-1.2.6 1.5.2 2.7.1 3 .7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.3-5.2 5.6.4.3.8 1 .8 2.1v3.1c0 .3.2.7.8.5A11.3 11.3 0 0 0 12 .8Z" />
      </svg>
  );
}
