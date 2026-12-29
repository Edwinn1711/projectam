"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError } from "@/components/field";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorMessage } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { type LoginInput, loginSchema, type RegisterInput, registerSchema } from "@/lib/schemas";

const OAUTH_ERRORS: Record<string, string> = {
  account_not_linked:
    "This email already has an account with a password. Sign in with the password instead.",
  access_denied: "The sign-in was cancelled.",
  email_not_found: "Your account there has no email address we can use. Try another method.",
};

function signInError(error: { code?: string; status: number }) {
  if (error.status === 429) return "Too many attempts. Wait a moment, then try again.";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "The email or password is wrong.";
  return "Could not sign you in. Try again.";
}

type Providers = { google: boolean; github: boolean };
type Props = { next: string; providers: Providers; oauthError?: string };

const linkClass = "font-medium text-primary underline-offset-4 hover:underline";

export function LoginForm({ next, providers, oauthError }: Props) {
  const [failure, setFailure] = useState(
    oauthError && (OAUTH_ERRORS[oauthError] ?? "The sign-in did not finish. Try again."),
  );
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const submit = handleSubmit(async (values) => {
    setFailure(undefined);
    const { error } = await authClient.signIn.email(values);
    if (error) return setFailure(signInError(error));
    window.location.assign(next);
  });

  return (
    <>
      <h1 className="text-3xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-muted-foreground">Sign in to continue with your projects.</p>
      <SocialButtons next={next} providers={providers} />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormError>{failure}</FormError>
        <Field id="email" label="Email" error={formState.errors.email?.message}>
          {(props) => <Input type="email" autoComplete="email" {...props} {...register("email")} />}
        </Field>
        <Field id="password" label="Password" error={formState.errors.password?.message}>
          {(props) => (
            <PasswordInput autoComplete="current-password" {...props} {...register("password")} />
          )}
        </Field>
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" {...register("rememberMe")} />
          Remember me
        </label>
        <Button type="submit" className="mt-1 rounded-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        No account yet?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className={linkClass}>
          Register
        </Link>
      </p>
    </>
  );
}

export function RegisterForm({ next, providers }: Props) {
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    setFailure(undefined);
    try {
      await api("POST", "/api/auth/register", values);
      window.location.assign(next);
    } catch (error) {
      if (error instanceof ApiError && error.fields.email) {
        setError("email", { message: error.fields.email });
      } else {
        setFailure(errorMessage(error));
      }
    }
  });

  return (
    <>
      <h1 className="text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-muted-foreground">Start a project or join your team.</p>
      <SocialButtons next={next} providers={providers} />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormError>{failure}</FormError>
        <Field id="name" label="Full name" error={errors.name?.message}>
          {(props) => <Input autoComplete="name" {...props} {...register("name")} />}
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          {(props) => <Input type="email" autoComplete="email" {...props} {...register("email")} />}
        </Field>
        <Field
          id="password"
          label="Password"
          hint="At least 8 characters"
          error={errors.password?.message}
        >
          {(props) => (
            <PasswordInput autoComplete="new-password" {...props} {...register("password")} />
          )}
        </Field>
        <Field
          id="confirmPassword"
          label="Confirm password"
          error={errors.confirmPassword?.message}
        >
          {(props) => (
            <PasswordInput autoComplete="new-password" {...props} {...register("confirmPassword")} />
          )}
        </Field>
        <Button type="submit" className="mt-1 rounded-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className={linkClass}>
          Sign in
        </Link>
      </p>
    </>
  );
}

function SocialButtons({ next, providers }: { next: string; providers: Providers }) {
  const [pending, setPending] = useState(false);

  async function signIn(provider: keyof Providers) {
    setPending(true);
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: next,
      errorCallbackURL: "/login",
    });
    if (error) setPending(false);
  }

  const missing = [!providers.google && "Google", !providers.github && "GitHub"].filter(Boolean);

  return (
    <div className="my-6">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Button
          variant="outline"
          className="rounded-full"
          disabled={!providers.google || pending}
          onClick={() => signIn("google")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5Z" />
            <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.7l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5Z" />
            <path fill="#FBBC05" d="M5.6 14.3a6.9 6.9 0 0 1 0-4.5v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-2.9Z" />
            <path fill="#EA4335" d="M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3c.9-2.7 3.4-4.7 6.4-4.7Z" />
          </svg>
          Google
        </Button>
        <Button
          variant="outline"
          className="rounded-full"
          disabled={!providers.github || pending}
          onClick={() => signIn("github")}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .8a11.3 11.3 0 0 0-3.6 22c.6.1.8-.2.8-.5v-2c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.7 1.2 3.3.9.1-.7.4-1.2.7-1.5-2.5-.3-5.2-1.3-5.2-5.6 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3 0 0 1-.3 3.1 1.2a10.8 10.8 0 0 1 5.7 0c2.1-1.5 3.1-1.2 3.1-1.2.6 1.5.2 2.7.1 3 .7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.3-5.2 5.6.4.3.8 1 .8 2.1v3.1c0 .3.2.7.8.5A11.3 11.3 0 0 0 12 .8Z" />
          </svg>
          GitHub
        </Button>
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {missing.join(" and ")} sign-in is off until a client ID and secret are set in .env.
        </p>
      )}
      <div className="mt-6 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
