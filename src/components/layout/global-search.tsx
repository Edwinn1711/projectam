"use client";

import { FolderKanban, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api-client";
import { STATUS_LABEL } from "@/lib/task-status";
import type { SearchResults } from "@/lib/types";

type Outcome = { q: string; results?: SearchResults; failure?: string };

export function GlobalSearch() {
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const term = q.trim();
  const current = outcome?.q === term ? outcome : undefined;

  useEffect(() => {
    if (!term) return;
    let ignore = false;
    const timer = setTimeout(async () => {
      let next: Outcome;
      try {
        const query = new URLSearchParams({ q: term });
        next = { q: term, results: await api<SearchResults>("GET", `/api/search?${query}`) };
      } catch (error) {
        next = { q: term, failure: errorMessage(error) };
      }
      // Jawaban untuk ketikan lama tidak boleh menimpa yang baru.
      if (!ignore) setOutcome(next);
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [term]);

  const close = () => setOpen(false);
  const empty = current?.results?.projects.length === 0 && current.results.tasks.length === 0;

  return (
    <form
      ref={root}
      role="search"
      className="relative w-full md:max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        if (!term) return;
        close();
        router.push(`/tasks?${new URLSearchParams({ q: term })}`);
      }}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={q}
        maxLength={100}
        placeholder="Search projects and tasks"
        aria-label="Search projects and tasks"
        className="rounded-full border-transparent bg-muted pl-10"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQ(event.target.value);
          setOpen(true);
        }}
      />
      {open && term && (
        // tabIndex membuat klik di area kosong tidak dianggap meninggalkan pencarian.
        <div
          tabIndex={-1}
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border bg-popover p-2 text-sm shadow-lg outline-none"
        >
          {!current ? (
            <p className="p-3 text-muted-foreground">Searching...</p>
          ) : current.failure ? (
            <p role="alert" className="p-3 text-destructive">
              {current.failure}
            </p>
          ) : empty ? (
            <p className="p-3 text-muted-foreground">
              No project or task matches &quot;{term}&quot;. Try a shorter word.
            </p>
          ) : (
            <>
              {current.results?.projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  onClick={close}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted"
                >
                  <FolderKanban className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate font-medium">{project.name}</span>
                </Link>
              ))}
              {current.results?.tasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  onClick={close}
                  className="block rounded-lg px-3 py-2 hover:bg-muted"
                >
                  <span className="block truncate font-medium">{task.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {STATUS_LABEL[task.status]} in {task.projectName}
                  </span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </form>
  );
}
