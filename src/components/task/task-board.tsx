"use client";

import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { MessageSquare, Paperclip } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/person-avatar";
import { DueDate, PriorityBadge, STATUS_STYLE } from "@/components/task/task-meta";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { canTransition, STATUS_LABEL, TASK_STATUSES, type TaskStatus } from "@/lib/task-status";
import type { TaskCounts, TaskSummary } from "@/lib/types";
import { useSelectedTask } from "@/lib/use-selected-task";
import { cn } from "@/lib/utils";

const COLUMN_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * Board per status. `totals` dan `moreHref` dipakai jika board hanya memuat sebagian task.
 */
export function TaskBoard({
  tasks,
  totals,
  moreHref,
}: {
  tasks: TaskSummary[];
  totals?: TaskCounts;
  moreHref?: string;
}) {
  const router = useRouter();
  const dndId = useId();
  // Salinan lokal supaya kartu langsung pindah. Diganti begitu server mengirim data baru.
  const [source, setSource] = useState(tasks);
  const [items, setItems] = useState(tasks);
  const [dragged, setDragged] = useState<TaskSummary>();
  if (source !== tasks) {
    setSource(tasks);
    setItems(tasks);
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Tahan sebentar sebelum menggeser, supaya layar sentuh tetap bisa digulir.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
      // Panah kiri dan kanan berpindah satu kolom penuh.
      coordinateGetter: (event, { currentCoordinates, context }) => {
        const step = COLUMN_STEP[event.code];
        const width = context.droppableRects.get(TASK_STATUSES[0])?.width;
        if (!step || !width) return undefined;
        event.preventDefault();
        return { ...currentCoordinates, x: currentCoordinates.x + step * (width + 12) };
      },
    }),
  );

  async function drop({ active, over }: DragEndEvent) {
    setDragged(undefined);
    const task = items.find((item) => item.id === active.id);
    const status = over?.id as TaskStatus | undefined;
    if (!task || !status || status === task.status) return;
    if (!canTransition(task.status, status)) {
      toast.error(
        `A task cannot move from ${STATUS_LABEL[task.status]} to ${STATUS_LABEL[status]}. The order is To Do, In Progress, Done.`,
      );
      return;
    }
    const place = (next: TaskStatus) =>
      setItems((current) =>
        current.map((item) => (item.id === task.id ? { ...item, status: next } : item)),
      );
    place(status);
    try {
      await api("PATCH", `/api/tasks/${task.id}/status`, { status });
      toast.success(`Moved to ${STATUS_LABEL[status]}`);
    } catch (error) {
      place(task.status);
      toast.error(errorMessage(error));
    }
    router.refresh();
  }

  // Dibacakan pembaca layar, jadi memakai judul task dan nama kolom, bukan ID.
  const nameOf = (id: string | number) => items.find((item) => item.id === id)?.title ?? "Task";
  const columnOf = (id: string | number) => STATUS_LABEL[id as TaskStatus];
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${columnOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} was dropped on ${columnOf(over.id)}.`
        : `${nameOf(active.id)} was dropped.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} was put back.`,
  };

  return (
    <DndContext
      id={dndId}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Enter to open the task. Press Space to pick it up, the left and right arrow keys to move it, Space to drop it, and Escape to cancel.",
        },
      }}
      sensors={sensors}
      onDragStart={({ active }) => setDragged(items.find((item) => item.id === active.id))}
      onDragCancel={() => setDragged(undefined)}
      onDragEnd={drop}
    >
      {/* relative: teks sr-only di dalamnya ikut tergulir, tidak melebarkan halaman. */}
      <div className="relative -mx-1 flex snap-x snap-proximity gap-3 overflow-x-auto px-1 pb-2">
        {TASK_STATUSES.map((status) => {
          const column = items.filter((item) => item.status === status);
          return (
            <Column
              key={status}
              status={status}
              // Selisih lokal ikut dihitung, supaya angka langsung cocok dengan kartu yang pindah.
              total={
                (totals?.[status] ?? 0) +
                column.length -
                (totals ? tasks.filter((item) => item.status === status).length : 0)
              }
              tasks={column}
              moreHref={moreHref && `${moreHref}?status=${status}`}
              blocked={
                dragged !== undefined &&
                dragged.status !== status &&
                !canTransition(dragged.status, status)
              }
            />
          );
        })}
      </div>
      <DragOverlay>{dragged && <CardBody task={dragged} lifted />}</DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  total,
  tasks,
  moreHref,
  blocked,
}: {
  status: TaskStatus;
  total: number;
  tasks: TaskSummary[];
  moreHref?: string;
  blocked: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const style = STATUS_STYLE[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      data-status={status}
      className={cn(
        "flex min-w-[16.5rem] flex-1 snap-start flex-col gap-3 rounded-2xl bg-muted p-3 transition-[background-color,opacity] dark:bg-muted/60",
        isOver && !blocked && "bg-secondary dark:bg-secondary",
        blocked && "opacity-50",
      )}
    >
      <h3 className="flex items-center gap-2 px-1 font-medium">
        <span className={cn("size-2.5 rounded-full", style.dot)} aria-hidden="true" />
        {STATUS_LABEL[status]}
        <span className="ml-auto text-sm font-normal text-muted-foreground">
          {total}
          <span className="sr-only"> {total === 1 ? "task" : "tasks"}</span>
        </span>
      </h3>
      {tasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input px-3 py-8 text-center text-sm text-muted-foreground">
          No tasks here
        </p>
      ) : (
        <ul className="grid gap-3">
          {tasks.map((task) => (
            <DraggableCard key={task.id} task={task} />
          ))}
        </ul>
      )}
      {moreHref && total > tasks.length && (
        <Button asChild variant="outline" className={cn("mt-auto bg-card", style.outline)}>
          <Link href={moreHref}>See more</Link>
        </Button>
      )}
    </section>
  );
}

function DraggableCard({ task }: { task: TaskSummary }) {
  const [selected, select] = useSelectedTask();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: task.id,
  });
  return (
    <li ref={setNodeRef} className={cn("relative", isDragging && "opacity-40")}>
      <CardBody task={task} selected={selected === task.id} />
      {/* Tombol menutupi seluruh kartu: klik atau Enter membuka detail, seret atau Space memindahkan. */}
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={task.title}
        onClick={() => select(selected === task.id ? null : task.id)}
        className="absolute inset-0 cursor-grab touch-manipulation rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing"
      />
    </li>
  );
}

function CardBody({
  task,
  selected = false,
  lifted = false,
}: {
  task: TaskSummary;
  selected?: boolean;
  lifted?: boolean;
}) {
  return (
    <article
      data-lifted={lifted || undefined}
      className={cn(
        "grid gap-3 rounded-xl p-3.5 shadow-panel transition-shadow",
        selected ? STATUS_STYLE[task.status].solid : "bg-card text-card-foreground hover:shadow-md",
        lifted && "rotate-2 cursor-grabbing shadow-xl",
      )}
    >
      <div>
        <PriorityBadge priority={task.priority} onColor={selected} />
        <h4 className="mt-2.5 leading-snug font-medium wrap-anywhere">{task.title}</h4>
        <p className={cn("mt-0.5 truncate text-sm", !selected && "text-muted-foreground")}>
          {task.project.name}
        </p>
      </div>
      <div className={cn("flex items-center gap-3 text-xs", !selected && "text-muted-foreground")}>
        <PersonAvatar person={task.assignee} className={cn(selected && "ring-2 ring-white/60")} />
        <DueDate task={task} onColor={selected} />
        <span className="ml-auto flex items-center gap-1">
          <MessageSquare className="size-3.5" aria-hidden="true" />
          {task.commentCount}
          <span className="sr-only">comments</span>
        </span>
        <span className="flex items-center gap-1">
          <Paperclip className="size-3.5" aria-hidden="true" />
          {task.attachmentCount}
          <span className="sr-only">attachments</span>
        </span>
      </div>
    </article>
  );
}
