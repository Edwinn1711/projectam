import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { calendarRange, TaskCalendar } from "@/components/task/task-calendar";
import { TaskWorkspace } from "@/components/task/task-panel";
import { listTasksBetween } from "@/server/services/tasks";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const user = await requireUser();
  const range = calendarRange((await searchParams).month);
  const tasks = await listTasksBetween(user, range.from, range.to);
  return (
    <TaskWorkspace version={tasks}>
      <div className="grid grid-cols-1 gap-3">
        <PageHeader title="Calendar" description="Tasks on the day they are due." />
        <div className="panel p-5">
          <TaskCalendar range={range} tasks={tasks} path="/calendar" />
        </div>
      </div>
    </TaskWorkspace>
  );
}
