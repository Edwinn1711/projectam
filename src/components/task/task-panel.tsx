"use client";

import { Maximize2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Attachments } from "@/components/attachments";
import { MemberRow } from "@/components/member-row";
import { PersonAvatar } from "@/components/person-avatar";
import { Comments } from "@/components/task/comments";
import { DeleteTaskButton, EditTaskButton, StatusStepper } from "@/components/task/task-actions";
import { DueDate, PriorityBadge } from "@/components/task/task-meta";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api-client";
import type { TaskDetail } from "@/lib/types";
import { useSelectedTask } from "@/lib/use-selected-task";

const WIDE = "(min-width: 1280px)";

function useIsWide() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/**
 * Isi halaman di kiri dan detail task terpilih di kanan. Di layar sempit, detail menjadi laci.
 * `version` harus berganti setiap data halaman dimuat ulang, supaya detail ikut diperbarui.
 */
export function TaskWorkspace({
  version,
  children,
}: {
  version: unknown;
  children: React.ReactNode;
}) {
  const [taskId, select] = useSelectedTask();
  const isWide = useIsWide();
  const close = () => select(null);

  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      {taskId && isWide && (
        <aside
          aria-label="Task details"
          className="panel sticky top-[5.5rem] max-h-[calc(100dvh-6.5rem)] w-[23rem] shrink-0 overflow-y-auto p-5"
        >
          <TaskPanel key={taskId} taskId={taskId} version={version} onClose={close} />
        </aside>
      )}
      <Sheet open={Boolean(taskId) && !isWide} onOpenChange={(open) => !open && close()}>
        <SheetContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="block overflow-y-auto p-5 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        >
          <SheetTitle className="sr-only">Task details</SheetTitle>
          {taskId && <TaskPanel key={taskId} taskId={taskId} version={version} onClose={close} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TaskPanel({
  taskId,
  version,
  onClose,
}: {
  taskId: string;
  version: unknown;
  onClose: () => void;
}) {
  const [task, setTask] = useState<TaskDetail>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let ignore = false;
    api<TaskDetail>("GET", `/api/tasks/${encodeURIComponent(taskId)}`).then(
      (result) => {
        if (ignore) return;
        setTask(result);
        setFailure(undefined);
      },
      (error) => !ignore && setFailure(errorMessage(error)),
    );
    return () => {
      ignore = true;
    };
  }, [taskId, version]);

  return (
    <>
      <div className="mb-4 flex items-center gap-1">
        <h2 className="flex-1 text-lg font-semibold">Details</h2>
        <Button asChild variant="ghost" size="icon-sm" aria-label="Open full page">
          <Link href={`/tasks/${taskId}`}>
            <Maximize2 />
          </Link>
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Close details" onClick={onClose}>
          <X />
        </Button>
      </div>
      {failure ? (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      ) : task ? (
        <PanelContent task={task} onClose={onClose} />
      ) : (
        <div className="grid gap-4" aria-busy="true">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-20" />
          <Skeleton className="h-32" />
        </div>
      )}
    </>
  );
}

function PanelContent({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  return (
    <>
      <h3 className="text-xl leading-snug font-semibold wrap-anywhere">{task.title}</h3>
      <Tabs defaultValue="details" className="mt-4 gap-5">
        <TabsList className="w-full group-data-horizontal/tabs:h-10">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="messages">Messages ({task.comments.length})</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="grid gap-5">
          <StatusStepper task={task} />
          <TaskFacts task={task} />
          <section>
            <h4 className="font-medium">Description</h4>
            <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
              {task.description}
            </p>
          </section>
          <section>
            <h4 className="mb-2 font-medium">Attachments</h4>
            <Attachments
              attachments={task.attachments}
              uploadPath={`/api/tasks/${task.id}/attachments`}
            />
          </section>
          <div className="flex justify-between border-t pt-4">
            <EditTaskButton task={task} />
            <DeleteTaskButton task={task} onDone={onClose} />
          </div>
        </TabsContent>
        <TabsContent value="messages">
          <Comments taskId={task.id} comments={task.comments} />
        </TabsContent>
        <TabsContent value="members">
          <ul className="divide-y">
            {task.members.map((member) => (
              <MemberRow key={member.id} member={member} />
            ))}
          </ul>
        </TabsContent>
      </Tabs>
    </>
  );
}

export function TaskFacts({ task }: { task: TaskDetail }) {
  const rows: [string, React.ReactNode][] = [
    [
      "Project",
      <Link
        key="project"
        href={`/projects/${task.project.id}`}
        className="text-primary underline-offset-2 hover:underline"
      >
        {task.project.name}
      </Link>,
    ],
    ["Created by", <PersonName key="creator" person={task.createdBy} />],
    ["Assigned to", <PersonName key="assignee" person={task.assignee} />],
    ["Due date", <DueDate key="due" task={task} />],
    ["Priority", <PriorityBadge key="priority" priority={task.priority} />],
  ];
  return (
    <dl className="grid grid-cols-[6.5rem_1fr] items-center gap-y-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PersonName({ person }: { person: TaskDetail["createdBy"] }) {
  return (
    <span className="flex items-center gap-2">
      <PersonAvatar person={person} className="size-6 text-[0.65rem]" />
      {person?.name ?? "Deleted user"}
    </span>
  );
}
