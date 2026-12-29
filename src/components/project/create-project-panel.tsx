"use client";

import { FolderPlus } from "lucide-react";
import { useState } from "react";
import { CreateProjectForm } from "@/components/project/project-form";
import { Button } from "@/components/ui/button";
import { PROJECT_PANEL_COOKIE, savePreference } from "@/lib/preferences";
import { cn } from "@/lib/utils";

/**
 * "auto" berarti terbuka di layar lebar dan tertutup di layar sempit, tempat formulirnya
 * akan mendorong statistik dan task jauh ke bawah.
 */
type PanelState = "auto" | "open" | "closed";

export function CreateProjectPanel({ closed }: { closed: boolean }) {
  const [state, setState] = useState<PanelState>(closed ? "closed" : "auto");

  function change(next: boolean) {
    savePreference(PROJECT_PANEL_COOKIE, next ? "open" : "closed");
    setState(next ? "open" : "closed");
  }

  return (
    <section className="panel p-5" aria-labelledby="new-project-heading">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="new-project-heading" className="flex-1 text-lg font-semibold">
          {state !== "closed" && (
            <span className={cn(state === "auto" && "max-lg:hidden")}>Project info</span>
          )}
          {state !== "open" && (
            <span className={cn(state === "auto" && "lg:hidden")}>Start a new project</span>
          )}
        </h2>
        {state !== "open" && (
          <Button className={cn(state === "auto" && "lg:hidden")} onClick={() => change(true)}>
            <FolderPlus /> New project
          </Button>
        )}
      </div>
      {state !== "closed" && (
        <div className={cn("mt-4", state === "auto" && "max-lg:hidden")}>
          <CreateProjectForm onCancel={() => change(false)} />
        </div>
      )}
    </section>
  );
}
