"use client";

import { type Column, DataTable } from "@/components/data-table";
import { PersonAvatar } from "@/components/person-avatar";
import { DueDate, PriorityBadge, StatusBadge } from "@/components/task/task-meta";
import { TaskTitleButton } from "@/components/task/task-title-button";
import type { TaskSummary } from "@/lib/types";

const columns: Column<TaskSummary>[] = [
  {
    id: "title",
    header: "Task",
    cell: ({ row: { original: task } }) => (
      <div className="max-w-80 min-w-44 whitespace-normal">
        <TaskTitleButton taskId={task.id}>{task.title}</TaskTitleButton>
        <p className="text-muted-foreground">{task.project.name}</p>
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
    cell: ({ row }) => (
      <span className="flex items-center gap-2">
        <PersonAvatar person={row.original.assignee} />
        {row.original.assignee.name}
      </span>
    ),
  },
  { id: "due", header: "Due date", cell: ({ row }) => <DueDate task={row.original} /> },
];

export function TaskTable({ tasks }: { tasks: TaskSummary[] }) {
  return <DataTable data={tasks} columns={columns} caption="Tasks" />;
}
