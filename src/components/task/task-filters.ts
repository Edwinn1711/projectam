import type { FilterSelect } from "@/components/filter-bar";
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, TASK_STATUSES } from "@/lib/task-status";

const toOptions = (items: { id: string; name: string }[]) =>
  items.map((item) => ({ value: item.id, label: item.name }));

/** Daftar filter task. `projects` hanya diisi di halaman lintas project. */
export function taskFilterSelects({
  people,
  projects,
}: {
  people: { id: string; name: string }[];
  projects?: { id: string; name: string }[];
}): FilterSelect[] {
  return [
    ...(projects
      ? [{ name: "projectId", label: "Project", all: "All projects", options: toOptions(projects) }]
      : []),
    {
      name: "status",
      label: "Status",
      all: "All statuses",
      options: TASK_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
    },
    { name: "assigneeId", label: "Assignee", all: "All assignees", options: toOptions(people) },
    {
      name: "priority",
      label: "Priority",
      all: "All priorities",
      options: PRIORITIES.map((priority) => ({ value: priority, label: PRIORITY_LABEL[priority] })),
    },
    {
      name: "due",
      label: "Due date",
      all: "Any due date",
      options: [
        { value: "overdue", label: "Overdue" },
        { value: "today", label: "Due today" },
        { value: "week", label: "Next 7 days" },
      ],
    },
    {
      name: "sort",
      label: "Sort by",
      fallback: "due",
      options: [
        { value: "due", label: "Sort: due date" },
        { value: "newest", label: "Sort: newest" },
        { value: "oldest", label: "Sort: oldest" },
        { value: "priority", label: "Sort: priority" },
      ],
    },
  ];
}
