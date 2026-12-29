"use client";

import { ArrowRight, CircleCheck, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/confirm-action";
import { STATUS_STYLE } from "@/components/task/task-meta";
import { EditTaskForm } from "@/components/task/task-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api-client";
import { nextStatus, STATUS_LABEL, TASK_STATUSES } from "@/lib/task-status";
import type { TaskDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Tiga langkah status dan tombol ke langkah berikutnya. Server tetap menolak lompatan. */
export function StatusStepper({ task }: { task: TaskDetail }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const next = nextStatus(task.status);
  const reached = TASK_STATUSES.indexOf(task.status);

  async function advance() {
    if (!next) return;
    setPending(true);
    try {
      await api("PATCH", `/api/tasks/${task.id}/status`, { status: next });
      toast.success(`Moved to ${STATUS_LABEL[next]}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  return (
    <div>
      <ol className="grid grid-cols-3 gap-1.5" aria-label="Status">
        {TASK_STATUSES.map((status, index) => (
          <li
            key={status}
            aria-current={status === task.status ? "step" : undefined}
            className="text-xs font-medium"
          >
            <span
              className={cn(
                "mb-1.5 block h-1.5 rounded-full",
                index <= reached ? STATUS_STYLE[task.status].dot : "bg-muted",
              )}
            />
            <span className={index === reached ? "" : "text-muted-foreground"}>
              {STATUS_LABEL[status]}
            </span>
          </li>
        ))}
      </ol>
      {next ? (
        <Button className="mt-4 w-full" disabled={pending} onClick={advance}>
          {pending ? "Moving..." : `Move to ${STATUS_LABEL[next]}`}
          {next === "DONE" ? <CircleCheck /> : <ArrowRight />}
        </Button>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">This task is finished.</p>
      )}
    </div>
  );
}

export function EditTaskButton({ task }: { task: TaskDetail }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Edit task</DialogTitle>
        </DialogHeader>
        <EditTaskForm
          task={task}
          onSaved={() => {
            setOpen(false);
            toast.success("Task saved");
            router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function DeleteTaskButton({ task, onDone }: { task: TaskDetail; onDone: () => void }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          <Trash2 /> Delete
        </Button>
      }
      title="Delete this task?"
      description={`"${task.title}" and its comments and attachments will be deleted. This cannot be undone.`}
      confirmLabel="Delete task"
      successMessage="Task deleted"
      path={`/api/tasks/${task.id}`}
      onDone={onDone}
    />
  );
}
