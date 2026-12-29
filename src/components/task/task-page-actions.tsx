"use client";

import { useRouter } from "next/navigation";
import { DeleteTaskButton, EditTaskButton } from "@/components/task/task-actions";
import type { TaskDetail } from "@/lib/types";

export function TaskPageActions({ task }: { task: TaskDetail }) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2">
      <EditTaskButton task={task} />
      <DeleteTaskButton
        task={task}
        onDone={() => router.replace(`/projects/${task.project.id}`)}
      />
    </div>
  );
}
