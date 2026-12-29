import { Columns3, Table2 } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/filter-bar";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { TaskBoard } from "@/components/task/task-board";
import { taskFilterSelects } from "@/components/task/task-filters";
import { TaskWorkspace } from "@/components/task/task-panel";
import { TaskTable } from "@/components/task/task-table";
import { readFilter, taskFilterSchema } from "@/lib/schemas";
import { listProjects } from "@/server/services/projects";
import { listTasks } from "@/server/services/tasks";
import { listTeam } from "@/server/services/team";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const user = await requireUser();
  const query = await searchParams;
  const isBoard = query.view === "board";
  const filter = readFilter(taskFilterSchema, query);
  const [result, projects, people] = await Promise.all([
    listTasks(user, filter, isBoard ? 60 : 20),
    listProjects(user),
    listTeam(user),
  ]);
  const { q, status, priority, assigneeId, projectId, due } = filter;
  const isFiltered = Boolean(q || status || priority || assigneeId || projectId || due);

  const hrefFor = (view?: string) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string" && !["view", "page", "task"].includes(key)) {
        params.set(key, value);
      }
    }
    if (view) params.set("view", view);
    return `/tasks${params.size ? `?${params}` : ""}`;
  };

  return (
    <TaskWorkspace version={result}>
      <div className="grid grid-cols-1 gap-3">
        <PageHeader
          title="Tasks"
          description={
            user.role === "ADMIN" ? "Tasks from every project." : "Tasks from all your projects."
          }
        />
        <div className="panel grid grid-cols-1 gap-4 p-5">
          <LinkTabs
            label="Task views"
            tabs={[
              { href: hrefFor(), label: "Table", icon: <Table2 />, active: !isBoard },
              { href: hrefFor("board"), label: "Board", icon: <Columns3 />, active: isBoard },
            ]}
          />
          <FilterBar searchLabel="Search tasks" selects={taskFilterSelects({ people, projects })} />
          {result.items.length === 0 ? (
            isFiltered || result.total > 0 ? (
              <EmptyState title="No task matches these filters">
                Change or clear the filters to see more tasks.
              </EmptyState>
            ) : (
              <EmptyState title="No tasks yet">
                Create a project, then use Create Task at the top of the page.
              </EmptyState>
            )
          ) : (
            <>
              {isBoard ? <TaskBoard tasks={result.items} /> : <TaskTable tasks={result.items} />}
              <Pagination {...result} noun="tasks" path="/tasks" query={query} />
            </>
          )}
        </div>
      </div>
    </TaskWorkspace>
  );
}
