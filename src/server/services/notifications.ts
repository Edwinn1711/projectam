import type { Prisma } from "@/generated/prisma/client";
import type { NotificationInfo } from "@/lib/types";
import { db } from "../db";
import { notFound } from "../errors";
import type { Actor } from "../permissions";

type Message = { title: string; message: string; link: string };

/**
 * Mengirim notifikasi ke anggota project saja. Orang yang sudah dikeluarkan tidak lagi
 * menerima isi project, dan pelaku tidak diberi tahu tentang tindakannya sendiri.
 */
export async function notifyMembers(
  tx: Prisma.TransactionClient,
  actor: Actor,
  projectId: string,
  userIds: (string | null)[],
  message: Message,
) {
  const recipients = [...new Set(userIds)].filter((id) => id !== null && id !== actor.id);
  if (recipients.length === 0) return;
  const members = await tx.projectMember.findMany({
    where: { projectId, userId: { in: recipients as string[] } },
    select: { userId: true },
  });
  await tx.notification.createMany({
    data: members.map(({ userId }) => ({ userId, ...message, message: message.message.slice(0, 500) })),
  });
}

export async function listNotifications(actor: Actor) {
  const [rows, unread] = await Promise.all([
    db.notification.findMany({
      where: { userId: actor.id },
      select: { id: true, title: true, message: true, link: true, isRead: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    countUnread(actor),
  ]);
  const items: NotificationInfo[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
  return { items, unread };
}

export const countUnread = (actor: Actor) =>
  db.notification.count({ where: { userId: actor.id, isRead: false } });

export async function markAllRead(actor: Actor): Promise<void> {
  await db.notification.updateMany({
    where: { userId: actor.id, isRead: false },
    data: { isRead: true },
  });
}

export async function markRead(actor: Actor, notificationId: string): Promise<void> {
  const { count } = await db.notification.updateMany({
    where: { id: notificationId, userId: actor.id },
    data: { isRead: true },
  });
  if (count === 0) throw notFound("Notification");
}
