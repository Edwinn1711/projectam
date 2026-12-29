"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string; className: string };

/**
 * Pesan tampil sebaris dengan label. Dengan begitu formulir tidak bergeser saat pesan muncul,
 * dan tombol tidak lari dari bawah kursor.
 */
export function AuthField({
  id,
  label,
  error,
  valid,
  validText,
  capsLockWarning = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  valid: boolean;
  validText?: string;
  capsLockWarning?: boolean;
  children: (props: ControlProps) => React.ReactNode;
}) {
  const [capsLock, setCapsLock] = useState(false);
  const checkCapsLock = (event: React.KeyboardEvent) => {
    if (capsLockWarning) setCapsLock(event.getModifierState("CapsLock"));
  };
  const noteId = `${id}-note`;
  return (
    <div
      className="grid gap-2"
      onKeyDown={checkCapsLock}
      onKeyUp={checkCapsLock}
      onBlur={() => setCapsLock(false)}
    >
      <div className="flex min-h-5 items-center justify-between gap-3">
        <Label htmlFor={id} className="shrink-0">
          {label}
        </Label>
        <p
          id={noteId}
          aria-live="polite"
          className={cn(
            "flex items-center gap-1 text-right text-sm leading-5",
            capsLock ? "text-progress" : error ? "text-destructive" : "text-done",
          )}
        >
          {capsLock ? (
            "Caps Lock is on"
          ) : error ? (
            error
          ) : valid ? (
            <>
              {validText}
              <Check className="size-4 animate-in zoom-in-50" aria-hidden="true" />
            </>
          ) : null}
        </p>
      </div>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": noteId,
        className: "h-11 rounded-xl px-3.5",
      })}
    </div>
  );
}
