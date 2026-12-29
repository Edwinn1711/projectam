import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/task/task-meta";
import { formatDate, fromDateString, today } from "@/lib/dates";
import { progressOf, totalTasks } from "@/lib/progress";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { listProjects } from "@/server/services/projects";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Goals" };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) =>
  Math.round((fromDateString(to).getTime() - fromDateString(from).getTime()) / DAY_MS);

/** Membandingkan task yang selesai dengan waktu yang sudah terpakai. */
function measure(project: ProjectSummary, dueDate: string) {
  const progress = progressOf(project.taskCounts);
  const start = project.startDate ?? project.createdAt.slice(0, 10);
  const length = Math.max(daysBetween(start, dueDate), 1);
  const elapsed = Math.min(Math.max(Math.round((daysBetween(start, today()) / length) * 100), 0), 100);
  const daysLeft = daysBetween(today(), dueDate);
  const finished = totalTasks(project.taskCounts) > 0 && progress === 100;
  const state = finished
    ? { label: "Reached", className: "bg-done/12 text-done" }
    : daysLeft < 0
      ? { label: "Overdue", className: "bg-destructive/10 text-destructive" }
      : progress >= elapsed
        ? { label: "On track", className: "bg-todo/12 text-todo" }
        : { label: "Behind", className: "bg-progress/12 text-progress" };
  return { progress, elapsed, daysLeft, state };
}

export default async function GoalsPage() {
  const projects = await listProjects(await requireUser(), { sort: "due" });
  const goals = projects.flatMap((project) =>
    project.dueDate ? [{ project, dueDate: project.dueDate }] : [],
  );
  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader
        title="Goals"
        description="Each project with a due date is a goal: finish all its tasks before that day."
      />
      {goals.length === 0 ? (
        <div className="panel p-5">
          <EmptyState title="No goals yet">
            Give a project a due date in its settings to follow it here.
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {goals.map(({ project, dueDate }) => {
            const goal = measure(project, dueDate);
            return (
              <li key={project.id} className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold wrap-anywhere">
                    <Link
                      href={`/projects/${project.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {project.name}
                    </Link>
                  </h2>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
                      goal.state.className,
                    )}
                  >
                    {goal.state.label}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Due {formatDate(dueDate)},{" "}
                  {goal.daysLeft >= 0
                    ? `${goal.daysLeft} days left`
                    : `${-goal.daysLeft} days late`}
                </p>
                <div className="mt-5 grid grid-cols-[6rem_1fr_3rem] items-center gap-x-3 gap-y-3 text-sm">
                  <span>Tasks done</span>
                  <ProgressBar value={goal.progress} label="Tasks done" />
                  <span className="text-right font-medium">{goal.progress}%</span>
                  <span className="text-muted-foreground">Time used</span>
                  <ProgressBar value={goal.elapsed} label="Time used" />
                  <span className="text-right text-muted-foreground">{goal.elapsed}%</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
