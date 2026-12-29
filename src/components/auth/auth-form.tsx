"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { type FieldPath, type FieldValues, useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { AuthField } from "@/components/auth/auth-field";
import { type AuthPhase, useAuthScene, useReportProgress } from "@/components/auth/auth-scene";
import { type Providers, SocialButtons } from "@/components/auth/social-buttons";
import { prefersReducedMotion } from "@/components/auth/use-card-flight";
import { FormError } from "@/components/field";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorMessage } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { passwordStrength } from "@/lib/password-strength";
import { type LoginInput, loginSchema, type RegisterInput, registerSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { DemoAccount } from "@/server/demo";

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

type Props = { next: string; providers: Providers };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Memberi waktu kartu sampai di Done sebelum halaman berganti. */
async function openApp(next: string) {
  if (!prefersReducedMotion()) await wait(900);
  window.location.assign(next);
}

/** Tahap formulir, dan pendaftaran kolom yang memeriksa isinya saat ditinggalkan. */
function useAuthSteps<T extends FieldValues>(form: UseFormReturn<T>) {
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<"checking" | "done">();
  const phase: AuthPhase = result ?? (started ? "filling" : "idle");
  const { errors } = form.formState;

  const field = (name: FieldPath<T>) =>
    form.register(name, {
      onChange: () => {
        setStarted(true);
        if (errors[name]) void form.trigger(name);
      },
      // Kolom yang dilewati tanpa diisi tidak langsung disalahkan.
      onBlur: (event) => {
        if (event.target.value) void form.trigger(name);
      },
    });

  return { phase, field, setResult, start: () => setStarted(true) };
}

export function LoginForm({
  next,
  providers,
  demoAccounts,
  oauthError,
}: Props & { demoAccounts: DemoAccount[]; oauthError?: string }) {
  const scene = useAuthScene();
  const [failure, setFailure] = useState(
    oauthError && (OAUTH_ERRORS[oauthError] ?? "The sign-in did not finish. Try again."),
  );
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: scene.email, password: "", rememberMe: true },
  });
  const { errors } = form.formState;
  const { phase, field, setResult, start } = useAuthSteps(form);
  const values = useWatch({ control: form.control });
  const emailValid = loginSchema.shape.email.safeParse(values.email).success;
  useReportProgress("login", phase, [emailValid, Boolean(values.password)]);
  const busy = phase === "checking" || phase === "done";

  async function signIn(input: LoginInput, wrongMessage?: string) {
    setFailure(undefined);
    setResult("checking");
    const { error } = await authClient.signIn.email(input);
    if (error) {
      setResult(undefined);
      const wrong = error.code === "INVALID_EMAIL_OR_PASSWORD";
      setFailure((wrong && wrongMessage) || signInError(error));
      return;
    }
    setResult("done");
    await openApp(next);
  }

  async function fillDemo({ email, password }: DemoAccount) {
    const input = { email, password, rememberMe: true };
    form.reset(input);
    start();
    // Kartu singgah dulu di In Progress. Aturannya berlaku juga di sini.
    if (!prefersReducedMotion()) await wait(500);
    await signIn(input, "The demo account is missing. Run npm run db:seed, then try again.");
  }

  return (
    <Panel from="left">
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Welcome back</h1>
      <SocialButtons next={next} providers={providers} onStart={start} />
      {/* post: jika dikirim sebelum JavaScript aktif, password tidak masuk ke URL. */}
      <form
        method="post"
        onSubmit={form.handleSubmit((input) => signIn(input))}
        noValidate
        className="grid gap-4"
      >
        <FormError>{failure}</FormError>
        <AuthField id="email" label="Email" error={errors.email?.message} valid={emailValid}>
          {(props) => (
            <Input
              type="email"
              autoComplete="email"
              placeholder="e.g. name@company.com"
              {...props}
              {...field("email")}
              onInput={(event) => scene.setEmail(event.currentTarget.value)}
            />
          )}
        </AuthField>
        <AuthField
          id="password"
          label="Password"
          error={errors.password?.message}
          valid={false}
          capsLockWarning
        >
          {(props) => (
            <PasswordInput
              autoComplete="current-password"
              placeholder="Your Projectam password"
              {...props}
              {...field("password")}
            />
          )}
        </AuthField>
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" {...form.register("rememberMe")} />
          Remember me
        </label>
        <SubmitButton phase={phase} idle="Sign in" checking="Signing in..." />
      </form>
      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-title" className="mt-7">
          <h2 id="demo-title" className="text-sm text-muted-foreground">
            Just looking around? Use a demo account.
          </h2>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {demoAccounts.map((account) => (
              <Button
                key={account.email}
                variant="secondary"
                disabled={busy}
                onClick={() => fillDemo(account)}
                className="h-auto flex-col items-start gap-0 rounded-xl px-3.5 py-2.5 text-left"
              >
                {account.label}
                <span className="text-xs font-normal">{account.hint}</span>
              </Button>
            ))}
          </div>
        </section>
      )}
    </Panel>
  );
}

export function RegisterForm({ next, providers }: Props) {
  const scene = useAuthScene();
  const [failure, setFailure] = useState<React.ReactNode>();
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: scene.email, password: "", confirmPassword: "" },
  });
  const { errors } = form.formState;
  const { phase, field, setResult, start } = useAuthSteps(form);
  const { name = "", email = "", password = "", confirmPassword = "" } = useWatch({
    control: form.control,
  });
  const { shape } = registerSchema;
  const valid = {
    name: shape.name.safeParse(name).success,
    email: shape.email.safeParse(email).success,
    password: shape.password.safeParse(password).success,
    confirmPassword: password !== "" && password === confirmPassword,
  };
  useReportProgress("register", phase, Object.values(valid));
  // Selama yang diketik masih awalan yang benar, belum ada yang perlu disalahkan.
  const differs = confirmPassword !== "" && !password.startsWith(confirmPassword);

  const submit = form.handleSubmit(async (input) => {
    setFailure(undefined);
    setResult("checking");
    try {
      await api("POST", "/api/auth/register", input);
    } catch (error) {
      setResult(undefined);
      if (error instanceof ApiError && error.fields.email) {
        form.setError("email", { message: "Already registered" }, { shouldFocus: true });
        setFailure(
          <>
            An account with this email already exists.{" "}
            <Link href={{ pathname: "/login", query: { next } }} className="font-medium underline">
              Sign in instead
            </Link>
          </>,
        );
      } else {
        setFailure(errorMessage(error));
      }
      return;
    }
    setResult("done");
    await openApp(next);
  });

  return (
    <Panel from="right">
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Create your account</h1>
      <SocialButtons next={next} providers={providers} onStart={start} />
      <form method="post" onSubmit={submit} noValidate className="grid gap-4">
        <FormError>{failure}</FormError>
        <AuthField id="name" label="Full name" error={errors.name?.message} valid={valid.name}>
          {(props) => (
            <Input
              autoComplete="name"
              placeholder="e.g. Budi Santoso"
              {...props}
              {...field("name")}
            />
          )}
        </AuthField>
        <AuthField id="email" label="Email" error={errors.email?.message} valid={valid.email}>
          {(props) => (
            <Input
              type="email"
              autoComplete="email"
              placeholder="e.g. name@company.com"
              {...props}
              {...field("email")}
              onInput={(event) => scene.setEmail(event.currentTarget.value)}
            />
          )}
        </AuthField>
        <div>
          <AuthField
            id="password"
            label="Password"
            error={errors.password?.message}
            valid={valid.password}
            capsLockWarning
          >
            {(props) => (
              <PasswordInput
                autoComplete="new-password"
                placeholder="At least 8 characters"
                {...props}
                {...field("password")}
              />
            )}
          </AuthField>
          <StrengthMeter password={password} personal={[name, email]} />
        </div>
        <AuthField
          id="confirmPassword"
          label="Confirm password"
          error={
            differs
              ? "Passwords do not match"
              : valid.confirmPassword
                ? undefined
                : errors.confirmPassword?.message
          }
          valid={valid.confirmPassword}
          validText="Passwords match"
          capsLockWarning
        >
          {(props) => (
            <PasswordInput
              autoComplete="new-password"
              placeholder="Type the same password again"
              {...props}
              {...field("confirmPassword")}
            />
          )}
        </AuthField>
        <SubmitButton phase={phase} idle="Create account" checking="Creating account..." />
      </form>
    </Panel>
  );
}

/** Masuk dari sisi tab yang dipilih. */
function Panel({ from, children }: { from: "left" | "right"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "animate-in duration-300 ease-out fade-in",
        from === "left" ? "slide-in-from-left-6" : "slide-in-from-right-6",
      )}
    >
      {children}
    </div>
  );
}

function SubmitButton({
  phase,
  idle,
  checking,
}: {
  phase: AuthPhase;
  idle: string;
  checking: string;
}) {
  const busy = phase === "checking" || phase === "done";
  return (
    <Button
      type="submit"
      disabled={busy}
      className={cn(
        "mt-1 h-11 rounded-xl text-base disabled:opacity-100",
        phase === "done" && "bg-done text-on-status",
      )}
    >
      {phase === "checking" && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {phase === "checking" ? checking : phase === "done" ? "Done. Opening Projectam..." : idle}
    </Button>
  );
}

const STRENGTH_COLOR = ["bg-high", "bg-high", "bg-medium", "bg-todo", "bg-done"];

function StrengthMeter({ password, personal }: { password: string; personal: string[] }) {
  const { score, label, tip } = passwordStrength(password, personal);
  const typed = password !== "";
  return (
    <div className="mt-2.5">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className="h-1.5 overflow-hidden rounded-full bg-muted dark:bg-input/50">
            <span
              className={cn(
                "block h-full origin-left rounded-full transition-[scale,background-color] duration-300",
                STRENGTH_COLOR[score],
                typed && score >= step ? "scale-x-100" : "scale-x-0",
              )}
            />
          </span>
        ))}
      </div>
      <p aria-live="polite" className="mt-1.5 text-sm text-muted-foreground">
        {typed && score > 0 && <span className="font-medium text-foreground">{label}. </span>}
        {typed ? tip : "A few unrelated words work well"}
      </p>
    </div>
  );
}
