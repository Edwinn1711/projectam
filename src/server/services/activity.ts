import type { ActivityAction, Prisma } from "@/generated/prisma/client";
import type { Activity, Page } from "@/lib/types";
import { db } from "../db";
import { type Actor, isAdmin, visibleProjects } from "../permissions";

export const personSelect = { id: true, name: true, email: true, image: true } as const;

type Entry = {
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  action: ActivityAction;
  /** Kalimat tanpa pelaku, misalnya: moved "Login page". */
  description: string;
  oldValue?: string | null;
  newValue?: string | null;
};

/** Selalu dipanggil di dalam transaksi perubahan yang dicatatnya. */
export async function logActivity(tx: Prisma.TransactionClient, ...entries: Entry[]) {
  await tx.activityLog.createMany({ data: entries });
}

export const activitySelect = {
  id: true,
  action: true,
  description: true,
  oldValue: true,
  newValue: true,
  createdAt: true,
  user: { select: personSelect },
  project: { select: { id: true, name: true } },
  task: { select: { id: true, title: true } },
} as const;

type ActivityRow = Omit<Activity, "createdAt" | "actor"> & {
  createdAt: Date;
  user: Activity["actor"];
};

export const toActivity = ({ user, createdAt, ...row }: ActivityRow): Activity => ({
  ...row,
  actor: user,
  createdAt: createdAt.toISOString(),
});

const PAGE_SIZE = 20;

export async function listActivities(
  actor: Actor,
  { projectId, page = 1, pageSize = PAGE_SIZE }: { projectId?: string; page?: number; pageSize?: number } = {},
): Promise<Page<Activity>> {
  // Catatan project yang sudah dihapus tidak punya project, jadi hanya Admin yang melihatnya.
  const where: Prisma.ActivityLogWhereInput = {
    projectId,
    ...(!isAdmin(actor) && { project: visibleProjects(actor) }),
  };
  const [rows, total] = await Promise.all([
    db.activityLog.findMany({
      where,
      select: activitySelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.activityLog.count({ where }),
  ]);
  return { items: rows.map(toActivity), total, page, pageSize };
}
