"use client";

import { type Column, DataTable, NARROW_ONLY } from "@/components/data-table";
import { PersonAvatar } from "@/components/person-avatar";
import { DueDate, PriorityBadge, StatusBadge } from "@/components/task/task-meta";
import { TaskTitleButton } from "@/components/task/task-title-button";
import type { TaskSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const columns: Column<TaskSummary>[] = [
  {
    id: "title",
    header: "Task",
    cell: ({ row: { original: task } }) => (
      <div className="max-w-80 wrap-anywhere whitespace-normal @3xl:min-w-44">
        <TaskTitleButton taskId={task.id}>{task.title}</TaskTitleButton>
        <p className="text-muted-foreground">{task.project.name}</p>
        <div className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5", NARROW_ONLY)}>
          <PriorityBadge priority={task.priority} />
          <DueDate task={task} />
          <Assignee task={task} />
        </div>
      </div>
    ),
  },
  { id: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  {
    id: "priority",
    header: "Priority",
    cell: ({ row }) => <PriorityBadge priority={row.original.priority} />,
  },
  {
    id: "assignee",
    header: "Assignee",
    cell: ({ row }) => <Assignee task={row.original} />,
  },
  { id: "due", header: "Due date", cell: ({ row }) => <DueDate task={row.original} /> },
];

function Assignee({ task }: { task: TaskSummary }) {
  return (
    <span className="flex items-center gap-2">
      <PersonAvatar person={task.assignee} />
      {task.assignee.name}
    </span>
  );
}

export function TaskTable({ tasks }: { tasks: TaskSummary[] }) {
  return (
    <DataTable
      data={tasks}
      columns={columns}
      caption="Tasks"
      wideOnly={["priority", "assignee", "due"]}
    />
  );
}
