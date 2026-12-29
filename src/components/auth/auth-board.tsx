"use client";

import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Check, GripVertical, LoaderCircle } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { AuthMode, AuthPhase } from "@/components/auth/auth-scene";
import { useCardFlight } from "@/components/auth/use-card-flight";
import { Logo } from "@/components/layout/logo";
import { canTransition, STATUS_LABEL, TASK_STATUSES, type TaskStatus } from "@/lib/task-status";
import { cn } from "@/lib/utils";

const YOUR_CARD: Record<AuthMode, { title: string; steps: string[] }> = {
  login: { title: "Sign in to Projectam", steps: ["Email", "Password"] },
  register: {
    title: "Create your account",
    steps: ["Full name", "Email", "Password", "Confirmation"],
  },
};

const HEADLINE: Record<AuthMode, Record<AuthPhase, string>> = {
  login: {
    idle: "Pick up where your team left off",
    filling: "You are in progress",
    checking: "Checking your details",
    done: "Done. Opening your board",
  },
  register: {
    idle: "Your first task is already on the board",
    filling: "You are in progress",
    checking: "Setting up your account",
    done: "Done. Welcome to the team",
  },
};

// Kartu dikirim ke Done sebelum server menjawab, lalu kembali jika ditolak, sama seperti di board asli.
const YOUR_STATUS: Record<AuthPhase, TaskStatus> = {
  idle: "TODO",
  filling: "IN_PROGRESS",
  checking: "DONE",
  done: "DONE",
};

/** Kartu yang bisa dimainkan. Teksnya menjelaskan aturan status selangkah demi selangkah. */
const PLAY_CARDS: { id: string; text: Record<TaskStatus, string> }[] = [
  {
    id: "jump",
    text: {
      TODO: "Try dropping me straight into Done",
      IN_PROGRESS: "Now Done will take me",
      DONE: "One step at a time works",
    },
  },
  {
    id: "step",
    text: {
      TODO: "Drag me to In Progress",
      IN_PROGRESS: "Drag me to Done",
      DONE: "Finished work stays here",
    },
  },
];

// Tiga batang dengan panjang berbeda, seperti logo Projectam.
const COLUMN_SHAPE: Record<TaskStatus, string> = {
  TODO: "min-h-40 lg:row-span-2 lg:min-h-0",
  IN_PROGRESS: "min-h-34 lg:min-h-[48dvh]",
  DONE: "min-h-28 lg:min-h-[34dvh]",
};

const COLUMN_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
const RULE = "Drag a card. It moves one step at a time, just like your tasks will.";

export function AuthBoard({
  mode,
  phase,
  done,
}: {
  mode: AuthMode;
  phase: AuthPhase;
  done: boolean[];
}) {
  const dndId = useId();
  const board = useRef<HTMLDivElement>(null);
  const flyFrom = useCardFlight(board);
  const [places, setPlaces] = useState<Record<string, TaskStatus>>({
    jump: "TODO",
    step: "IN_PROGRESS",
  });
  const [dragged, setDragged] = useState<string>();
  const [note, setNote] = useState(RULE);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, { currentCoordinates, context }) => {
        const step = COLUMN_STEP[event.code];
        const width = context.droppableRects.get(TASK_STATUSES[0])?.width;
        if (!step || !width) return undefined;
        event.preventDefault();
        return { ...currentCoordinates, x: currentCoordinates.x + step * (width + 16) };
      },
    }),
  );

  function drop({ active, over, delta }: DragEndEvent) {
    const id = String(active.id);
    const from = places[id];
    const to = over?.id as TaskStatus | undefined;
    setDragged(undefined);
    flyFrom(id, delta);
    if (!to || to === from) return;
    if (canTransition(from, to)) {
      setPlaces({ ...places, [id]: to });
      setNote(`Moved to ${STATUS_LABEL[to]}.`);
    } else if (from === "TODO") {
      setNote("Not yet. A task goes through In Progress before Done.");
    } else {
      setNote("Tasks only move forward, so this one stays.");
    }
  }

  const textOf = (id: string | number) =>
    PLAY_CARDS.find((card) => card.id === id)?.text[places[id]] ?? "Card";
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up: ${textOf(active.id)}.`,
    onDragOver: ({ over }) => (over ? `Over ${STATUS_LABEL[over.id as TaskStatus]}.` : undefined),
    // Hasilnya dibacakan lewat catatan di bawah judul.
    onDragEnd: () => undefined,
    onDragCancel: () => "The card was put back.",
  };

  return (
    <aside
      aria-label="Try the board"
      data-phase={phase}
      className="auth-stage order-first p-4 pb-5 text-white lg:sticky lg:top-0 lg:order-none lg:grid lg:min-h-dvh lg:self-start lg:p-8"
    >
      <Logo className="mb-4 w-fit text-white lg:hidden" />
      <DndContext
        id={dndId}
        sensors={sensors}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Press Space to pick up the card, the left and right arrow keys to move it, Space to drop it, and Escape to cancel.",
          },
        }}
        onDragStart={({ active }) => setDragged(String(active.id))}
        onDragCancel={({ active, delta }) => {
          flyFrom(String(active.id), delta);
          setDragged(undefined);
        }}
        onDragEnd={drop}
      >
        <div
          ref={board}
          className="relative grid grid-cols-3 items-start gap-2 lg:grid-rows-[auto_1fr] lg:gap-4"
        >
          {TASK_STATUSES.map((status, index) => (
            <Column
              key={status}
              status={status}
              index={index}
              target={
                dragged === undefined || places[dragged] === status
                  ? undefined
                  : canTransition(places[dragged], status)
                    ? "open"
                    : "blocked"
              }
            >
              {YOUR_STATUS[phase] === status && (
                <YourCard key={mode} mode={mode} phase={phase} done={done} />
              )}
              {PLAY_CARDS.filter((card) => places[card.id] === status).map((card) => (
                <PlayCard key={card.id} id={card.id} text={card.text[status]} />
              ))}
            </Column>
          ))}
          <div className="col-span-2 hidden self-end pt-10 lg:block">
            <p className="max-w-lg text-4xl leading-[1.05] font-semibold tracking-tight text-balance xl:text-6xl">
              {HEADLINE[mode][phase]}
            </p>
            <p role="status" className="mt-5 max-w-md text-white/90">
              {note}
            </p>
          </div>
        </div>
      </DndContext>
    </aside>
  );
}

function Column({
  status,
  index,
  target,
  children,
}: {
  status: TaskStatus;
  index: number;
  /** Boleh tidaknya kartu yang sedang diseret diletakkan di sini. */
  target?: "open" | "blocked";
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      style={{ animationDelay: `${index * 110}ms` }}
      className={cn(
        "auth-column flex flex-col gap-2 rounded-2xl p-2 outline-2 -outline-offset-2 outline-transparent transition-[background-color,outline-color] lg:h-full lg:gap-3 lg:rounded-[2rem] lg:p-3 xl:p-4",
        status !== "TODO" && "lg:h-auto",
        COLUMN_SHAPE[status],
        target === "open" && "outline-white/70 outline-dashed",
        target === "open" && isOver && "outline-white outline-solid",
        target === "blocked" && isOver && "outline-white/40",
      )}
    >
      <h2 className="flex items-center justify-between px-1 py-0.5 text-xs font-medium lg:text-base">
        {STATUS_LABEL[status]}
        {target === "blocked" && isOver && <span className="text-sm">Not yet</span>}
      </h2>
      <ul className="grid grid-cols-1 gap-2 lg:gap-3">{children}</ul>
    </section>
  );
}

function YourCard({ mode, phase, done }: { mode: AuthMode; phase: AuthPhase; done: boolean[] }) {
  const { title, steps } = YOUR_CARD[mode];
  const finished = phase === "done";
  return (
    <li
      data-card={`you-${mode}`}
      className="relative rounded-xl bg-card p-2.5 text-card-foreground shadow-xl lg:rounded-2xl lg:p-4"
    >
      <p className="flex items-start justify-between gap-2 text-xs leading-tight font-semibold lg:text-lg">
        {title}
        {phase === "checking" && (
          <LoaderCircle className="size-4 shrink-0 animate-spin lg:size-5" aria-hidden="true" />
        )}
        {finished && (
          <Check className="size-4 shrink-0 animate-in text-done zoom-in-50 lg:size-5" aria-hidden="true" />
        )}
      </p>
      <ul className="mt-2.5 flex gap-1 lg:mt-3 lg:grid lg:gap-1.5" aria-hidden="true">
        {steps.map((step, index) => {
          const checked = finished || done[index];
          return (
            <li key={step} className="flex flex-1 items-center gap-2 text-sm text-muted-foreground">
              <span
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors lg:flex lg:size-4 lg:flex-none lg:items-center lg:justify-center",
                  checked ? "bg-done text-on-status" : "bg-input",
                )}
              >
                {checked && <Check className="hidden size-3 lg:block" strokeWidth={3} />}
              </span>
              <span className={cn("hidden lg:inline", checked && "text-foreground")}>{step}</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function PlayCard({ id, text }: { id: string; text: string }) {
  const { setNodeRef, attributes, listeners, transform, isDragging } = useDraggable({ id });
  return (
    <li
      data-card={id}
      className={cn("relative hidden lg:block", isDragging && "z-30")}
      style={
        transform
          ? { transform: `translate(${transform.x}px, ${transform.y}px) rotate(3deg)` }
          : undefined
      }
    >
      <button
        ref={setNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        className={cn(
          "auth-play-card flex w-full cursor-grab touch-manipulation items-start gap-1.5 rounded-2xl p-3 text-left text-sm leading-snug font-medium transition-shadow outline-none focus-visible:ring-3 focus-visible:ring-white active:cursor-grabbing",
          isDragging && "shadow-2xl",
        )}
      >
        <GripVertical className="mt-0.5 size-4 shrink-0 opacity-60" aria-hidden="true" />
        {text}
      </button>
    </li>
  );
}
