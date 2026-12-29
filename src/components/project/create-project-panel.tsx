"use client";

import { FolderPlus } from "lucide-react";
import { useState } from "react";
import { CreateProjectForm } from "@/components/project/project-form";
import { Button } from "@/components/ui/button";
import { PROJECT_PANEL_COOKIE, savePreference } from "@/lib/preferences";

export function CreateProjectPanel({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);

  function change(next: boolean) {
    savePreference(PROJECT_PANEL_COOKIE, next ? "open" : "closed");
    setOpen(next);
  }

  return (
    <section className="panel p-5" aria-labelledby="new-project-heading">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="new-project-heading" className="flex-1 text-lg font-semibold">
          {open ? "Project info" : "Start a new project"}
        </h2>
        {!open && (
          <Button onClick={() => change(true)}>
            <FolderPlus /> New project
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-4">
          <CreateProjectForm onCancel={() => change(false)} />
        </div>
      )}
    </section>
  );
}
