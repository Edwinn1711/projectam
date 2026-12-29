import type { Prisma } from "@/generated/prisma/client";
import type { Comment } from "@/lib/types";
import { db } from "../db";
import { forbidden, notFound } from "../errors";
import { type Actor, canRemoveContribution, requireTaskAccess, visibleProjects } from "../permissions";
import { logActivity, personSelect } from "./activity";
import { notifyMembers } from "./notifications";

export const commentSelect = {
  id: true,
  content: true,
  createdAt: true,
  user: { select: personSelect },
} as const;

type CommentRow = Prisma.TaskCommentGetPayload<{ select: typeof commentSelect }>;

export const toComment = (
  actor: Actor,
  project: { ownerId: string },
  { user, createdAt, ...comment }: CommentRow,
): Comment => ({
  ...comment,
  author: user,
  createdAt: createdAt.toISOString(),
  canDelete: canRemoveContribution(actor, user?.id ?? null, project),
});

export async function listComments(actor: Actor, taskId: string): Promise<Comment[]> {
  const task = await requireTaskAccess(actor, taskId);
  const rows = await db.taskComment.findMany({
    where: { taskId },
    select: commentSelect,
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => toComment(actor, task.project, row));
}

export async function addComment(actor: Actor, taskId: string, content: string): Promise<Comment> {
  const task = await requireTaskAccess(actor, taskId);
  return db.$transaction(async (tx) => {
    const earlier = await tx.taskComment.findMany({
      where: { taskId },
      select: { userId: true },
      distinct: ["userId"],
    });
    const row = await tx.taskComment.create({
      data: { taskId, userId: actor.id, content },
      select: commentSelect,
    });
    await logActivity(tx, {
      userId: actor.id,
      projectId: task.projectId,
      taskId,
      action: "COMMENT_ADDED",
      description: `commented on "${task.title}"`,
    });
    await notifyMembers(
      tx,
      actor,
      task.projectId,
      [task.assigneeId, task.createdById, ...earlier.map((comment) => comment.userId)],
      {
        title: `New comment on ${task.title}`.slice(0, 120),
        message: `${row.user?.name}: ${content}`,
        link: `/tasks/${taskId}`,
      },
    );
    return toComment(actor, task.project, row);
  });
}

export async function deleteComment(actor: Actor, commentId: string): Promise<void> {
  const comment = await db.taskComment.findFirst({
    where: { id: commentId, task: { project: visibleProjects(actor) } },
    select: { userId: true, task: { select: { project: { select: { ownerId: true } } } } },
  });
  if (!comment) throw notFound("Comment");
  if (!canRemoveContribution(actor, comment.userId, comment.task.project)) {
    throw forbidden("Only the author, the project owner, or an Admin can delete this comment.");
  }
  await db.taskComment.delete({ where: { id: commentId } });
}

/** Task yang punya komentar, percakapan terbaru lebih dulu. Untuk halaman Messages. */
export async function listConversations(actor: Actor) {
  const groups = await db.taskComment.groupBy({
    by: ["taskId"],
    where: { task: { project: visibleProjects(actor) } },
    _max: { createdAt: true },
    _count: true,
    orderBy: { _max: { createdAt: "desc" } },
    take: 50,
  });
  const tasks = await db.task.findMany({
    where: { id: { in: groups.map((group) => group.taskId) } },
    select: {
      id: true,
      title: true,
      project: { select: { name: true } },
      comments: {
        select: { content: true, createdAt: true, user: { select: personSelect } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return groups.flatMap((group) => {
    const task = byId.get(group.taskId);
    const last = task?.comments[0];
    if (!task || !last) return [];
    return {
      taskId: task.id,
      title: task.title,
      projectName: task.project.name,
      count: group._count,
      lastAuthor: last.user,
      lastMessage: last.content,
      lastAt: last.createdAt.toISOString(),
    };
  });
}
