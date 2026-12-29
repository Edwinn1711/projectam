import type { Prisma } from "@/generated/prisma/client";
import type { Role, UserFilter } from "@/lib/schemas";
import type { Page, UserDetail, UserRow } from "@/lib/types";
import { db } from "../db";
import { conflict, notFound } from "../errors";
import { type Actor, requireAdmin } from "../permissions";
import { personSelect } from "./activity";

const PAGE_SIZE = 10;

const rowSelect = {
  ...personSelect,
  role: true,
  createdAt: true,
  _count: { select: { ownedProjects: true } },
  memberships: { select: { _count: { select: { assignedTasks: true } } } },
} satisfies Prisma.UserSelect;

const toRow = ({
  _count,
  memberships,
  createdAt,
  ...user
}: Prisma.UserGetPayload<{ select: typeof rowSelect }>): UserRow => ({
  ...user,
  createdAt: createdAt.toISOString(),
  ownedProjects: _count.ownedProjects,
  assignedTasks: memberships.reduce((sum, member) => sum + member._count.assignedTasks, 0),
});

const ORDER_BY: Record<UserFilter["sort"], Prisma.UserOrderByWithRelationInput[]> = {
  name: [{ name: "asc" }, { id: "asc" }],
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
};

export async function listUsers(
  actor: Actor,
  { q, role, sort = "name", page = 1 }: Partial<UserFilter> = {},
): Promise<Page<UserRow>> {
  requireAdmin(actor);
  const where: Prisma.UserWhereInput = {
    role,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      select: rowSelect,
      orderBy: ORDER_BY[sort],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.user.count({ where }),
  ]);
  return { items: rows.map(toRow), total, page, pageSize: PAGE_SIZE };
}

export async function getUserDetail(actor: Actor, userId: string): Promise<UserDetail> {
  requireAdmin(actor);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      ...rowSelect,
      memberships: {
        select: {
          ...rowSelect.memberships.select,
          project: { select: { id: true, name: true, ownerId: true } },
        },
        orderBy: { joinedAt: "desc" },
      },
      accounts: { select: { providerId: true } },
      sessions: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 },
    },
  });
  if (!user) throw notFound("User");
  const { accounts, sessions, ...row } = user;
  return {
    ...toRow(row),
    signInMethods: accounts.map((account) => account.providerId),
    lastActiveAt: sessions[0]?.updatedAt.toISOString() ?? null,
    projects: row.memberships.map(({ project }) => ({
      id: project.id,
      name: project.name,
      isOwner: project.ownerId === userId,
    })),
  };
}

/**
 * Mengunci semua baris Admin sebelum memeriksa jumlahnya. Tanpa kunci, dua Admin yang
 * saling menurunkan role pada saat bersamaan bisa membuat sistem tanpa Admin.
 */
async function assertNotLastAdmin(tx: Prisma.TransactionClient, userId: string) {
  const admins = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE`;
  if (admins.length === 1 && admins[0].id === userId) {
    throw conflict("LAST_ADMIN", "This is the last Admin. Make someone else an Admin first.");
  }
}

export async function changeRole(actor: Actor, userId: string, role: Role) {
  requireAdmin(actor);
  return db.$transaction(async (tx) => {
    if (role !== "ADMIN") await assertNotLastAdmin(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw notFound("User");
    return tx.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true, name: true, email: true, role: true },
    });
  });
}

export async function deleteUser(actor: Actor, userId: string): Promise<void> {
  requireAdmin(actor);
  if (actor.id === userId) {
    throw conflict("CANNOT_DELETE_SELF", "You cannot delete your own account.");
  }
  await db.$transaction(async (tx) => {
    await assertNotLastAdmin(tx, userId);
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { name: true, _count: { select: { ownedProjects: true } } },
    });
    if (!user) throw notFound("User");
    if (user._count.ownedProjects > 0) {
      throw conflict(
        "USER_OWNS_PROJECTS",
        `${user.name} still owns ${user._count.ownedProjects} project(s). Transfer or delete them first.`,
      );
    }
    const tasks = await tx.task.count({ where: { assigneeId: userId } });
    if (tasks > 0) {
      throw conflict(
        "USER_HAS_TASKS",
        `${user.name} is still assigned to ${tasks} task(s). Reassign them first.`,
      );
    }
    await tx.user.delete({ where: { id: userId } });
  });
}
