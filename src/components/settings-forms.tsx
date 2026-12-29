"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { applyTheme, type Theme } from "@/lib/preferences";
import { type ChangePasswordInput, changePasswordSchema, profileSchema } from "@/lib/schemas";

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const { register, handleSubmit, formState } = useForm<{ name: string }>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name },
  });
  const submit = handleSubmit(async (values) => {
    const { error } = await authClient.updateUser(values);
    if (error) return void toast.error("Could not save your name. Try again.");
    toast.success("Name saved");
    router.refresh();
  });
  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-4">
      <Field id="profile-name" label="Full name" error={formState.errors.name?.message}>
        {(props) => <Input autoComplete="name" {...props} {...register("name")} />}
      </Field>
      <Field id="profile-email" label="Email" hint="The email address cannot be changed">
        {(props) => <Input value={email} readOnly className="bg-muted" {...props} />}
      </Field>
      <Button type="submit" className="justify-self-start" disabled={formState.isSubmitting}>
        {formState.isSubmitting ? "Saving..." : "Save name"}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, reset, formState } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { errors, isSubmitting } = formState;
  const submit = handleSubmit(async (values) => {
    setFailure(undefined);
    const { error } = await authClient.changePassword({ ...values, revokeOtherSessions: true });
    if (error) {
      return setFailure(
        error.code === "INVALID_PASSWORD"
          ? "The current password is wrong."
          : error.status === 429
            ? "Too many attempts. Wait a moment, then try again."
            : "Could not change the password. Try again.",
      );
    }
    reset();
    toast.success("Password changed. Other devices were signed out.");
  });
  return (
    <form method="post" onSubmit={submit} noValidate className="grid max-w-md gap-4">
      <FormError>{failure}</FormError>
      <Field id="current-password" label="Current password" error={errors.currentPassword?.message}>
        {(props) => (
          <PasswordInput
            autoComplete="current-password"
            {...props}
            {...register("currentPassword")}
          />
        )}
      </Field>
      <Field
        id="new-password"
        label="New password"
        hint="At least 8 characters"
        error={errors.newPassword?.message}
      >
        {(props) => (
          <PasswordInput autoComplete="new-password" {...props} {...register("newPassword")} />
        )}
      </Field>
      <Button type="submit" className="justify-self-start" disabled={isSubmitting}>
        {isSubmitting ? "Changing..." : "Change password"}
      </Button>
    </form>
  );
}

export function ThemeForm({ theme }: { theme: Theme }) {
  return (
    <fieldset className="flex gap-6">
      <legend className="sr-only">Theme</legend>
      {(["light", "dark"] as const).map((option) => (
        <label key={option} className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="theme"
            defaultChecked={theme === option}
            onChange={() => applyTheme(option)}
            className="size-4 accent-primary"
          />
          {option === "light" ? "Light" : "Dark"}
        </label>
      ))}
    </fieldset>
  );
}
