import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { CreateProjectPanel } from "@/components/project/create-project-panel";
import { TaskBoard } from "@/components/task/task-board";
import { DueDate, ProgressBar } from "@/components/task/task-meta";
import { TaskWorkspace } from "@/components/task/task-panel";
import { TaskTitleButton } from "@/components/task/task-title-button";
import { PROJECT_PANEL_COOKIE } from "@/lib/preferences";
import { progressOf } from "@/lib/progress";
import type { TaskSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getDashboard } from "@/server/services/dashboard";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [data, store] = await Promise.all([getDashboard(user), cookies()]);
  const { stats } = data;

  const cards = [
    { label: "Total projects", value: stats.totalProjects, href: "/projects" },
    { label: "Total tasks", value: stats.totalTasks, href: "/tasks" },
    { label: "To Do", value: stats.TODO, href: "/tasks?status=TODO", color: "text-todo" },
    {
      label: "In Progress",
      value: stats.IN_PROGRESS,
      href: "/tasks?status=IN_PROGRESS",
      color: "text-progress",
    },
    { label: "Completed", value: stats.DONE, href: "/tasks?status=DONE", color: "text-done" },
    {
      label: "Overdue",
      value: stats.overdue,
      href: "/tasks?due=overdue",
      color: stats.overdue > 0 ? "text-destructive" : undefined,
    },
  ];

  return (
    <TaskWorkspace version={data}>
      <div className="grid grid-cols-1 gap-3">
        <h1 className="sr-only">Dashboard</h1>
        <CreateProjectPanel initiallyOpen={store.get(PROJECT_PANEL_COOKIE)?.value !== "closed"} />

        <ul
          aria-label={user.role === "ADMIN" ? "All projects in numbers" : "Your projects in numbers"}
          className="panel grid grid-cols-2 gap-y-4 px-2 py-4 sm:grid-cols-3 xl:grid-cols-6"
        >
          {cards.map((card) => (
            <li key={card.label}>
              <Link
                href={card.href}
                className="block rounded-xl px-3 py-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className={cn("block text-3xl font-semibold tabular-nums", card.color)}>
                  {card.value}
                </span>
                <span className="text-sm text-muted-foreground">{card.label}</span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="panel p-5" aria-labelledby="recent-tasks-heading">
          <h2 id="recent-tasks-heading" className="mb-4 text-lg font-semibold">
            Recent tasks
          </h2>
          <TaskBoard tasks={data.recentTasks} totals={stats} moreHref="/tasks" />
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <Section title="My assigned tasks" href={`/tasks?assigneeId=${user.id}`}>
            <TaskList tasks={data.myTasks} empty="No open task is assigned to you." />
          </Section>
          <Section title="Upcoming deadlines" href="/calendar">
            <TaskList tasks={data.upcoming} empty="Nothing is due in the next 7 days." />
          </Section>
          <Section title="Recent projects" href="/projects">
            {data.projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No projects yet. Create the first one at the top of this page.
              </p>
            ) : (
              <ul className="grid gap-4">
                {data.projects.map((project) => {
                  const progress = progressOf(project.taskCounts);
                  return (
                    <li key={project.id}>
                      <div className="mb-1.5 flex justify-between gap-3 text-sm">
                        <Link
                          href={`/projects/${project.id}`}
                          className="truncate font-medium underline-offset-2 hover:text-primary hover:underline"
                        >
                          {project.name}
                        </Link>
                        <span className="text-muted-foreground">{progress}%</span>
                      </div>
                      <ProgressBar value={progress} label={`Progress of ${project.name}`} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
          <Section title="Recent activities" href="/activities">
            <ActivityList activities={data.activities} showProject />
          </Section>
        </div>
      </div>
    </TaskWorkspace>
  );
}

function Section({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel min-w-0 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          href={href}
          className="text-sm text-primary underline-offset-2 hover:underline"
        >
          View all
          <span className="sr-only">: {title}</span>
        </Link>
      </div>
      {children}
    </section>
  );
}

function TaskList({ tasks, empty }: { tasks: TaskSummary[]; empty: string }) {
  if (tasks.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <TaskTitleButton taskId={task.id}>{task.title}</TaskTitleButton>
            <p className="truncate text-muted-foreground">{task.project.name}</p>
          </div>
          <DueDate task={task} />
        </li>
      ))}
    </ul>
  );
}
