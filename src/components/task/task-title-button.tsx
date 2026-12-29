"use client";

import { cn } from "@/lib/utils";
import { useSelectedTask } from "@/lib/use-selected-task";

/** Judul task yang membuka panel detail di halaman yang sama. */
export function TaskTitleButton({
  taskId,
  className,
  children,
}: {
  taskId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [selected, select] = useSelectedTask();
  return (
    <button
      type="button"
      onClick={() => select(taskId)}
      aria-pressed={selected === taskId}
      className={cn(
        "rounded-md text-left font-medium underline-offset-2 outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:text-primary",
        className,
      )}
    >
      {children}
    </button>
  );
}
