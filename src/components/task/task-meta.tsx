import { CalendarDays, Flag } from "lucide-react";
import { formatDate, today } from "@/lib/dates";
import { type Priority, PRIORITY_LABEL, STATUS_LABEL, type TaskStatus } from "@/lib/task-status";
import { cn } from "@/lib/utils";

// Kelas ditulis utuh supaya Tailwind menemukannya.
export const STATUS_STYLE: Record<TaskStatus, { dot: string; badge: string; solid: string; outline: string }> = {
  TODO: {
    dot: "bg-todo",
    badge: "bg-todo/12 text-todo",
    solid: "bg-todo text-on-status",
    outline: "border-todo text-todo hover:bg-todo/10",
  },
  IN_PROGRESS: {
    dot: "bg-progress",
    badge: "bg-progress/12 text-progress",
    solid: "bg-progress text-on-status",
    outline: "border-progress text-progress hover:bg-progress/10",
  },
  DONE: {
    dot: "bg-done",
    badge: "bg-done/12 text-done",
    solid: "bg-done text-on-status",
    outline: "border-done text-done hover:bg-done/10",
  },
};

const PRIORITY_STYLE: Record<Priority, string> = {
  LOW: "bg-low/12 text-low",
  MEDIUM: "bg-medium/12 text-medium",
  HIGH: "bg-high/12 text-high",
};

const badgeClass =
  "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap";

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={cn(badgeClass, STATUS_STYLE[status].badge)}>{STATUS_LABEL[status]}</span>;
}

export function PriorityBadge({
  priority,
  onColor = false,
}: {
  priority: Priority;
  /** Untuk kartu yang latarnya sudah berwarna. */
  onColor?: boolean;
}) {
  return (
    <span className={cn(badgeClass, onColor ? "bg-white/25" : PRIORITY_STYLE[priority])}>
      <Flag className="size-3" aria-hidden="true" />
      {PRIORITY_LABEL[priority]}
      <span className="sr-only">priority</span>
    </span>
  );
}

export const isOverdue = (task: { dueDate: string; status: TaskStatus }) =>
  task.status !== "DONE" && task.dueDate < today();

export function DueDate({
  task,
  onColor = false,
}: {
  task: { dueDate: string; status: TaskStatus };
  onColor?: boolean;
}) {
  const overdue = isOverdue(task);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap",
        overdue && "font-medium",
        overdue && !onColor && "text-destructive",
      )}
    >
      <CalendarDays className="size-3.5" aria-hidden="true" />
      {formatDate(task.dueDate)}
      {overdue && <span className="sr-only">(overdue)</span>}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
    </div>
  );
}
