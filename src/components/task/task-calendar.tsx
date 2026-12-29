import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parse,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { STATUS_STYLE } from "@/components/task/task-meta";
import { TaskTitleButton } from "@/components/task/task-title-button";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/dates";
import type { TaskSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const DAY = "yyyy-MM-dd";
const MONDAY = { weekStartsOn: 1 } as const;

/** Rentang yang tampil untuk satu bulan: minggu penuh, Senin sampai Minggu. */
export function calendarRange(month: string | string[] | undefined) {
  const valid = typeof month === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
  const first = parse(`${valid ? month : today().slice(0, 7)}-01`, DAY, new Date());
  const start = startOfWeek(startOfMonth(first), MONDAY);
  const end = endOfWeek(endOfMonth(first), MONDAY);
  return { first, start, end, from: format(start, DAY), to: format(end, DAY) };
}

export function TaskCalendar({
  range,
  tasks,
  path,
  view,
}: {
  range: ReturnType<typeof calendarRange>;
  tasks: TaskSummary[];
  path: string;
  /** Parameter lain yang harus ikut di tautan pindah bulan. */
  view?: string;
}) {
  const { first, start, end } = range;
  const days = eachDayOfInterval({ start, end });
  const hrefTo = (offset: number) => {
    const params = new URLSearchParams(view ? { view } : {});
    params.set("month", format(addMonths(first, offset), "yyyy-MM"));
    return `${path}?${params}`;
  };

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{format(first, "MMMM yyyy")}</h2>
        <Button asChild variant="outline" size="icon-sm" aria-label="Previous month">
          <Link href={hrefTo(-1)}>
            <ChevronLeft />
          </Link>
        </Button>
        <Button asChild variant="outline" size="icon-sm" aria-label="Next month">
          <Link href={hrefTo(1)}>
            <ChevronRight />
          </Link>
        </Button>
      </div>
      <div className="relative overflow-x-auto">
        <div className="grid min-w-[44rem] grid-cols-7 overflow-hidden rounded-xl border">
          {days.slice(0, 7).map((day) => (
            <p key={day.toISOString()} className="bg-muted px-2 py-2 text-sm font-medium">
              {format(day, "EEE")}
            </p>
          ))}
          {days.map((day) => {
            const date = format(day, DAY);
            const isToday = date === today();
            return (
              <div
                key={date}
                className={cn(
                  "min-h-28 border-t p-1.5 not-[&:nth-child(7n)]:border-r",
                  !isSameMonth(day, first) && "bg-muted/50 text-muted-foreground",
                )}
              >
                <time
                  dateTime={date}
                  aria-current={isToday ? "date" : undefined}
                  className={cn(
                    "mb-1 flex size-6 items-center justify-center rounded-full text-sm",
                    isToday && "bg-primary font-semibold text-primary-foreground",
                  )}
                >
                  {format(day, "d")}
                </time>
                <ul className="grid gap-1">
                  {tasks
                    .filter((task) => task.dueDate === date)
                    .map((task) => (
                      <li key={task.id}>
                        <TaskTitleButton
                          taskId={task.id}
                          className={cn(
                            "line-clamp-2 w-full px-1.5 py-0.5 text-xs text-inherit",
                            STATUS_STYLE[task.status].badge,
                          )}
                        >
                          {task.title}
                        </TaskTitleButton>
                      </li>
                    ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
