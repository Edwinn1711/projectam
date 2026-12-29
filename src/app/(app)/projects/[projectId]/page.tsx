import { CalendarDays, Columns3, Files, Plus, Settings, Table2, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { Attachments } from "@/components/attachments";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/filter-bar";
import { LinkTabs } from "@/components/link-tabs";
import { MemberRow } from "@/components/member-row";
import { AvatarStack } from "@/components/person-avatar";
import { AddMemberForm, RemoveMemberButton } from "@/components/project/member-actions";
import { CreateTaskButton } from "@/components/task/create-task-button";
import { TaskBoard } from "@/components/task/task-board";
import { calendarRange, TaskCalendar } from "@/components/task/task-calendar";
import { taskFilterSelects } from "@/components/task/task-filters";
import { PriorityBadge, ProgressBar } from "@/components/task/task-meta";
import { TaskWorkspace } from "@/components/task/task-panel";
import { TaskTable } from "@/components/task/task-table";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { progressOf, totalTasks } from "@/lib/progress";
import { readFilter, taskFilterSchema } from "@/lib/schemas";
import type { ProjectDetail } from "@/lib/types";
import { orNotFound } from "@/server/page-data";
import { listMembers } from "@/server/services/members";
import { getProject } from "@/server/services/projects";
import { listProjectTasks, listTasksBetween } from "@/server/services/tasks";
import { requireUser } from "@/server/session";

type Props = PageProps<"/projects/[projectId]">;

const loadProject = cache(async (projectId: string) =>
  orNotFound(getProject(await requireUser(), projectId)),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadProject((await params).projectId)).name };
}

const VIEWS = [
  { id: "board", label: "Board", icon: <Columns3 /> },
  { id: "table", label: "Table", icon: <Table2 /> },
  { id: "calendar", label: "Calendar", icon: <CalendarDays /> },
  { id: "files", label: "Files", icon: <Files /> },
  { id: "members", label: "Members", icon: <Users /> },
] as const;

export default async function ProjectPage({ params, searchParams }: Props) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const project = await loadProject(projectId);
  const view = VIEWS.find((item) => item.id === query.view)?.id ?? "board";
  const path = `/projects/${projectId}`;
  const progress = progressOf(project.taskCounts);

  return (
    // project adalah objek baru di setiap pemuatan, jadi cocok sebagai penanda versi.
    <TaskWorkspace version={project}>
      <div className="grid grid-cols-1 gap-3">
        <div className="panel p-5">
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
            <Link href="/projects" className="hover:text-foreground hover:underline">
              Projects
            </Link>{" "}
            / {project.name}
          </nav>
          <div className="mt-2 flex flex-wrap items-start gap-x-6 gap-y-4">
            <div className="min-w-0 flex-1 basis-72">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold wrap-anywhere">{project.name}</h1>
                <PriorityBadge priority={project.priority} />
              </div>
              {project.shortDescription && <p className="mt-1">{project.shortDescription}</p>}
              {project.description && (
                <p className="mt-1 max-w-prose text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                  {project.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <AvatarStack people={project.members} total={project.memberCount} />
              {project.canManage && (
                <Button asChild variant="outline" size="icon" aria-label="Project settings">
                  <Link href={`${path}/settings`}>
                    <Settings />
                  </Link>
                </Button>
              )}
              <CreateTaskButton>
                <Plus /> Add task
              </CreateTaskButton>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <div className="flex w-full max-w-xs items-center gap-3">
              <ProgressBar value={progress} label="Project progress" />
              <span className="font-medium text-foreground">{progress}%</span>
            </div>
            <span>
              {project.taskCounts.DONE} of {totalTasks(project.taskCounts)} tasks done
            </span>
            <Timeline project={project} />
          </div>
        </div>

        <div className="panel grid grid-cols-1 gap-4 p-5">
          <LinkTabs
            label="Project views"
            tabs={VIEWS.map((item) => ({
              label: item.label,
              icon: item.icon,
              href: item.id === "board" ? path : `${path}?view=${item.id}`,
              active: item.id === view,
            }))}
          />
          {view === "files" ? (
            <div className="max-w-xl">
              <Attachments
                attachments={project.attachments}
                uploadPath={project.canManage ? `/api/projects/${projectId}/attachments` : undefined}
              />
            </div>
          ) : view === "members" ? (
            <ProjectMembers project={project} />
          ) : view === "calendar" ? (
            <ProjectCalendar projectId={projectId} month={query.month} />
          ) : (
            <ProjectTasks project={project} view={view} query={query} />
          )}
        </div>
      </div>
    </TaskWorkspace>
  );
}

function Timeline({ project }: { project: ProjectDetail }) {
  const { startDate, dueDate } = project;
  if (startDate && dueDate) {
    return (
      <span>
        {formatDate(startDate)} to {formatDate(dueDate)}
      </span>
    );
  }
  if (dueDate) return <span>Due {formatDate(dueDate)}</span>;
  if (startDate) return <span>Started {formatDate(startDate)}</span>;
  return null;
}

async function ProjectTasks({
  project,
  view,
  query,
}: {
  project: ProjectDetail;
  view: "board" | "table";
  query: Awaited<Props["searchParams"]>;
}) {
  const user = await requireUser();
  const [tasks, members] = await Promise.all([
    listProjectTasks(user, project.id, readFilter(taskFilterSchema, query)),
    listMembers(user, project.id),
  ]);
  if (totalTasks(project.taskCounts) === 0) {
    return (
      <EmptyState
        title="No tasks yet"
        action={
          <CreateTaskButton>
            <Plus /> Add the first task
          </CreateTaskButton>
        }
      >
        Break the work into tasks and assign each one to a member.
      </EmptyState>
    );
  }
  return (
    <>
      <FilterBar searchLabel="Search tasks" selects={taskFilterSelects({ people: members })} />
      {tasks.length === 0 ? (
        <EmptyState title="No task matches these filters">
          Change or clear the filters to see more tasks.
        </EmptyState>
      ) : view === "board" ? (
        <TaskBoard tasks={tasks} />
      ) : (
        <TaskTable tasks={tasks} />
      )}
    </>
  );
}

async function ProjectCalendar({
  projectId,
  month,
}: {
  projectId: string;
  month: string | string[] | undefined;
}) {
  const range = calendarRange(month);
  const tasks = await listTasksBetween(await requireUser(), range.from, range.to, projectId);
  return (
    <TaskCalendar range={range} tasks={tasks} path={`/projects/${projectId}`} view="calendar" />
  );
}

async function ProjectMembers({ project }: { project: ProjectDetail }) {
  const members = await listMembers(await requireUser(), project.id);
  return (
    <div className="grid max-w-xl grid-cols-1 gap-4">
      {project.canManage && <AddMemberForm projectId={project.id} />}
      <ul className="divide-y">
        {members.map((member) => (
          <MemberRow key={member.id} member={member}>
            {project.canManage && !member.isOwner && (
              <RemoveMemberButton projectId={project.id} member={member} />
            )}
          </MemberRow>
        ))}
      </ul>
    </div>
  );
}
