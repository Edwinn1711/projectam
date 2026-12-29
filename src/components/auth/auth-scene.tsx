"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { AuthBoard } from "@/components/auth/auth-board";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

export type AuthMode = "login" | "register";

/** idle: belum diisi. filling: sedang diisi. checking: menunggu server. done: berhasil. */
export type AuthPhase = "idle" | "filling" | "checking" | "done";

type Progress = { mode: AuthMode; phase: AuthPhase; done: boolean[] };

const AuthSceneContext = createContext<{
  /** Email dibawa saat berpindah antara login dan register. */
  email: string;
  setEmail: (email: string) => void;
  setProgress: (progress: Progress) => void;
} | null>(null);

export function useAuthScene() {
  const scene = useContext(AuthSceneContext);
  if (!scene) throw new Error("useAuthScene harus dipakai di dalam AuthScene");
  return scene;
}

/** Melaporkan isi formulir ke papan, supaya kartunya ikut bergerak. */
export function useReportProgress(mode: AuthMode, phase: AuthPhase, done: boolean[]) {
  const { setProgress } = useAuthScene();
  const progress = JSON.stringify({ mode, phase, done } satisfies Progress);
  useEffect(() => setProgress(JSON.parse(progress)), [progress, setProgress]);
}

/** Kerangka login dan register. Tetap terpasang saat berpindah halaman, jadi papannya tidak berkedip. */
export function AuthScene({ children }: { children: React.ReactNode }) {
  const mode: AuthMode = usePathname() === "/register" ? "register" : "login";
  const [email, setEmail] = useState("");
  const [progress, setProgress] = useState<Progress>({ mode, phase: "idle", done: [] });
  // Laporan dari halaman sebelumnya diabaikan sampai formulir baru melapor.
  const { phase, done } = progress.mode === mode ? progress : { phase: "idle" as const, done: [] };

  return (
    <AuthSceneContext value={{ email, setEmail, setProgress }}>
      <div className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] bg-card lg:grid-cols-[26rem_1fr] xl:grid-cols-[32rem_1fr] lg:grid-rows-1">
        <main className="flex flex-col px-5 pt-6 pb-10 sm:px-12 lg:px-8 lg:pt-10 xl:px-14">
          <Logo className="hidden w-fit lg:flex" />
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col lg:max-w-none lg:pt-12">
            <ModeTabs mode={mode} />
            {children}
          </div>
        </main>
        <AuthBoard mode={mode} phase={phase} done={done} />
      </div>
    </AuthSceneContext>
  );
}

const TABS = [
  { mode: "login", label: "Sign in" },
  { mode: "register", label: "Register" },
] as const;

function ModeTabs({ mode }: { mode: AuthMode }) {
  const next = useSearchParams().get("next");
  return (
    <nav aria-label="Account" className="relative grid grid-cols-2 rounded-full bg-muted p-1">
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-card shadow-sm transition-transform duration-300 ease-out dark:bg-secondary",
          mode === "register" && "translate-x-full",
        )}
      />
      {TABS.map((tab) => (
        <Link
          key={tab.mode}
          href={{ pathname: `/${tab.mode}`, query: next ? { next } : undefined }}
          aria-current={tab.mode === mode ? "page" : undefined}
          className={cn(
            "relative rounded-full py-2 text-center text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            tab.mode === mode ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
