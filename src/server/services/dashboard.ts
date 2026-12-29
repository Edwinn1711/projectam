import { fromDateString, today } from "@/lib/dates";
import { TASK_STATUSES } from "@/lib/task-status";
import { db } from "../db";
import { type Actor, visibleProjects } from "../permissions";
import { listActivities } from "./activity";
import { listProjects } from "./projects";
import { listTasks } from "./tasks";

const BOARD_LIMIT = 4;

/** Semua angka dihitung dari database, dibatasi pada project yang boleh dilihat actor. */
export async function getDashboard(actor: Actor) {
  const project = visibleProjects(actor);
  const [byStatus, overdue, totalProjects, projects, myTasks, upcoming, activities, ...columns] =
    await Promise.all([
      db.task.groupBy({ by: ["status"], where: { project }, _count: true }),
      db.task.count({
        where: { project, dueDate: { lt: fromDateString(today()) }, NOT: { status: "DONE" } },
      }),
      db.project.count({ where: project }),
      listProjects(actor, {}, 4),
      openTasks(actor, { assigneeId: actor.id }),
      openTasks(actor, { due: "week" }),
      listActivities(actor, { pageSize: 6 }),
      ...TASK_STATUSES.map((status) => listTasks(actor, { status, sort: "newest" }, BOARD_LIMIT)),
    ]);
  const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const group of byStatus) counts[group.status] = group._count;

  return {
    stats: {
      totalProjects,
      totalTasks: counts.TODO + counts.IN_PROGRESS + counts.DONE,
      ...counts,
      overdue,
    },
    recentTasks: columns.flatMap((column) => column.items),
    projects,
    myTasks,
    upcoming,
    activities: activities.items,
  };
}

/** Lima task belum selesai dengan tenggat terdekat. */
async function openTasks(actor: Actor, filter: { assigneeId?: string; due?: "week" }) {
  const [todo, inProgress] = await Promise.all([
    listTasks(actor, { ...filter, status: "TODO" }, 5),
    listTasks(actor, { ...filter, status: "IN_PROGRESS" }, 5),
  ]);
  return [...todo.items, ...inProgress.items]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
}
