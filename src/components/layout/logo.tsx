import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tiga kolom board yang membentuk huruf P. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      aria-label="Projectam, go to the dashboard"
      className={cn("flex items-center gap-2 text-xl font-semibold tracking-tight text-primary", className)}
    >
      <svg viewBox="0 0 24 24" className="size-7 shrink-0" fill="currentColor" aria-hidden="true">
        <rect x="3" y="3" width="5" height="18" rx="2.5" />
        <rect x="9.5" y="3" width="5" height="11.5" rx="2.5" />
        <rect x="16" y="3" width="5" height="8" rx="2.5" />
      </svg>
      <span>Projectam</span>
    </Link>
  );
}
