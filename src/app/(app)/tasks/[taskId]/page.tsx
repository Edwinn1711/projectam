import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { ActivityList } from "@/components/activity-list";
import { Attachments } from "@/components/attachments";
import { Comments } from "@/components/task/comments";
import { StatusStepper } from "@/components/task/task-actions";
import { PriorityBadge, StatusBadge } from "@/components/task/task-meta";
import { TaskPageActions } from "@/components/task/task-page-actions";
import { TaskFacts } from "@/components/task/task-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orNotFound } from "@/server/page-data";
import { getTask } from "@/server/services/tasks";
import { requireUser } from "@/server/session";

type Props = PageProps<"/tasks/[taskId]">;

const loadTask = cache(async (taskId: string) => orNotFound(getTask(await requireUser(), taskId)));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadTask((await params).taskId)).title };
}

export default async function TaskPage({ params }: Props) {
  const task = await loadTask((await params).taskId);
  return (
    <div className="grid items-start gap-3 xl:grid-cols-[1fr_23rem]">
      <div className="grid min-w-0 gap-3">
        <div className="panel p-5">
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
            <Link href="/projects" className="hover:text-foreground hover:underline">
              Projects
            </Link>{" "}
            /{" "}
            <Link
              href={`/projects/${task.project.id}`}
              className="hover:text-foreground hover:underline"
            >
              {task.project.name}
            </Link>
          </nav>
          <div className="mt-2 flex flex-wrap items-start gap-3">
            <h1 className="min-w-0 flex-1 basis-64 text-2xl font-semibold wrap-anywhere">
              {task.title}
            </h1>
            <TaskPageActions task={task} />
          </div>
          <div className="mt-3 flex gap-2">
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
          </div>
        </div>
        <section className="panel p-5">
          <h2 className="text-lg font-semibold">Description</h2>
          <p className="mt-2 max-w-prose wrap-anywhere whitespace-pre-wrap">{task.description}</p>
        </section>
        <section className="panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Attachments</h2>
          <div className="max-w-xl">
            <Attachments
              attachments={task.attachments}
              uploadPath={`/api/tasks/${task.id}/attachments`}
            />
          </div>
        </section>
        <Tabs defaultValue="messages" className="panel gap-5 p-5">
          <TabsList className="group-data-horizontal/tabs:h-10">
            <TabsTrigger value="messages" className="px-4">
              Messages ({task.comments.length})
            </TabsTrigger>
            <TabsTrigger value="activities" className="px-4">
              Activities
            </TabsTrigger>
          </TabsList>
          <TabsContent value="messages" className="max-w-2xl">
            <Comments taskId={task.id} comments={task.comments} />
          </TabsContent>
          <TabsContent value="activities" className="max-w-2xl">
            <ActivityList activities={task.activities} />
          </TabsContent>
        </Tabs>
      </div>
      <aside className="panel grid gap-6 p-5 max-xl:order-first">
        <StatusStepper task={task} />
        <TaskFacts task={task} />
      </aside>
    </div>
  );
}
