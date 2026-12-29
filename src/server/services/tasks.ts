import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, formatDate, fromDateString, toDateString, today } from "@/lib/dates";
import {
  type createTaskSchema,
  PAST_DUE_DATE_MESSAGE,
  type TaskFilter,
  type updateTaskSchema,
} from "@/lib/schemas";
import { canTransition, PRIORITY_LABEL, STATUS_LABEL, type TaskStatus } from "@/lib/task-status";
import type { Page, TaskDetail, TaskSummary } from "@/lib/types";
import { db } from "../db";
import { conflict, invalid } from "../errors";
import { type Actor, requireProjectMember, requireTaskAccess, visibleProjects } from "../permissions";
import { storage } from "../storage";
import { activitySelect, logActivity, personSelect, toActivity } from "./activity";
import {
  attachmentData,
  attachmentSelect,
  toAttachment,
  validateFiles,
  withStoredFiles,
} from "./attachments";
import { commentSelect, toComment } from "./comments";
import { listMembers } from "./members";
import { notifyMembers } from "./notifications";

const summarySelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  createdAt: true,
  project: { select: { id: true, name: true } },
  assignee: { select: { user: { select: personSelect } } },
  _count: { select: { attachments: true, comments: true } },
} satisfies Prisma.TaskSelect;

type SummaryRow = Prisma.TaskGetPayload<{ select: typeof summarySelect }>;

const toSummary = ({ _count, assignee, dueDate, createdAt, ...task }: SummaryRow): TaskSummary => ({
  ...task,
  dueDate: toDateString(dueDate),
  createdAt: createdAt.toISOString(),
  assignee: assignee.user,
  commentCount: _count.comments,
  attachmentCount: _count.attachments,
});

async function findAssignee(projectId: string, userId: string) {
  const member = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { user: { select: { name: true } } },
  });
  if (!member) {
    const message = "The assignee must be a member of this project.";
    throw invalid(message, { assigneeId: message });
  }
  return member.user;
}

const ORDER_BY: Record<TaskFilter["sort"], Prisma.TaskOrderByWithRelationInput[]> = {
  due: [{ dueDate: "asc" }, { createdAt: "asc" }],
  newest: [{ createdAt: "desc" }],
  oldest: [{ createdAt: "asc" }],
  priority: [{ priority: "desc" }, { dueDate: "asc" }],
};

function dueWhere(due: TaskFilter["due"]): Prisma.TaskWhereInput {
  const now = today();
  if (due === "overdue") {
    return { dueDate: { lt: fromDateString(now) }, NOT: { status: "DONE" } };
  }
  if (due === "today") return { dueDate: fromDateString(now) };
  if (due === "week") {
    return { dueDate: { gte: fromDateString(now), lte: fromDateString(addDays(now, 7)) } };
  }
  return {};
}

/** Batas akses selalu digabung dengan AND, jadi filter tidak pernah bisa memperluasnya. */
function taskWhere(actor: Actor, filter: Partial<TaskFilter>): Prisma.TaskWhereInput {
  return {
    AND: [
      { project: visibleProjects(actor) },
      {
        projectId: filter.projectId,
        status: filter.status,
        priority: filter.priority,
        assigneeId: filter.assigneeId,
      },
      dueWhere(filter.due),
      filter.q
        ? {
            OR: [
              { title: { contains: filter.q, mode: "insensitive" } },
              { description: { contains: filter.q, mode: "insensitive" } },
              { project: { name: { contains: filter.q, mode: "insensitive" } } },
            ],
          }
        : {},
    ],
  };
}

/** Task lintas project, per halaman. */
export async function listTasks(
  actor: Actor,
  filter: Partial<TaskFilter> = {},
  pageSize = 20,
): Promise<Page<TaskSummary>> {
  const where = taskWhere(actor, filter);
  const page = filter.page ?? 1;
  const [rows, total] = await Promise.all([
    db.task.findMany({
      where,
      select: summarySelect,
      orderBy: [...ORDER_BY[filter.sort ?? "due"], { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.task.count({ where }),
  ]);
  return { items: rows.map(toSummary), total, page, pageSize };
}

/** Semua task satu project, untuk board. */
export async function listProjectTasks(
  actor: Actor,
  projectId: string,
  filter: Partial<TaskFilter> = {},
): Promise<TaskSummary[]> {
  await requireProjectMember(actor, projectId);
  const rows = await db.task.findMany({
    where: taskWhere(actor, { ...filter, projectId }),
    select: summarySelect,
    orderBy: ORDER_BY[filter.sort ?? "due"],
  });
  return rows.map(toSummary);
}

/** Task yang tenggatnya jatuh di rentang tanggal, untuk kalender. */
export async function listTasksBetween(
  actor: Actor,
  from: string,
  to: string,
  projectId?: string,
): Promise<TaskSummary[]> {
  const rows = await db.task.findMany({
    where: {
      AND: [
        taskWhere(actor, { projectId }),
        { dueDate: { gte: fromDateString(from), lte: fromDateString(to) } },
      ],
    },
    select: summarySelect,
    orderBy: ORDER_BY.priority,
  });
  return rows.map(toSummary);
}

export async function getTask(actor: Actor, taskId: string): Promise<TaskDetail> {
  const { project, projectId } = await requireTaskAccess(actor, taskId);
  const [row, members] = await Promise.all([
    db.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        ...summarySelect,
        description: true,
        createdBy: { select: personSelect },
        attachments: { select: attachmentSelect, orderBy: { createdAt: "asc" } },
        comments: { select: commentSelect, orderBy: { createdAt: "asc" } },
        activities: { select: activitySelect, orderBy: { createdAt: "desc" }, take: 50 },
      },
    }),
    listMembers(actor, projectId),
  ]);
  const { attachments, comments, activities, description, createdBy, ...task } = row;
  return {
    ...toSummary(task),
    description,
    createdBy,
    members,
    attachments: attachments.map((file) => toAttachment(actor, project, file)),
    comments: comments.map((comment) => toComment(actor, project, comment)),
    activities: activities.map(toActivity),
  };
}

const notifyAssigned = (
  tx: Prisma.TransactionClient,
  actor: Actor,
  task: { id: string; title: string; projectId: string; assigneeId: string },
) =>
  notifyMembers(tx, actor, task.projectId, [task.assigneeId], {
    title: "New task for you",
    message: `You were assigned to ${task.title}.`,
    link: `/tasks/${task.id}`,
  });

export async function createTask(
  actor: Actor,
  projectId: string,
  input: z.infer<typeof createTaskSchema>,
  uploads: File[] = [],
): Promise<TaskDetail> {
  await requireProjectMember(actor, projectId);
  await findAssignee(projectId, input.assigneeId);
  const files = await validateFiles(uploads);

  const task = await withStoredFiles(files, () =>
    db.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          ...input,
          projectId,
          dueDate: fromDateString(input.dueDate),
          createdById: actor.id,
          attachments: { create: files.map((file) => attachmentData(file, actor.id)) },
        },
      });
      await logActivity(tx, {
        userId: actor.id,
        projectId,
        taskId: created.id,
        action: "TASK_CREATED",
        description: `created the task "${created.title}"`,
      });
      await notifyAssigned(tx, actor, created);
      return created;
    }),
  );
  return getTask(actor, task.id);
}

export async function updateTask(
  actor: Actor,
  taskId: string,
  input: z.infer<typeof updateTaskSchema>,
): Promise<TaskDetail> {
  const task = await requireTaskAccess(actor, taskId);
  const { dueDate, ...rest } = input;
  const oldDueDate = toDateString(task.dueDate);

  // Task yang sudah lewat tenggat tetap bisa diedit selama tanggalnya tidak diubah.
  if (dueDate && dueDate !== oldDueDate && dueDate < today()) {
    throw invalid(PAST_DUE_DATE_MESSAGE, { dueDate: PAST_DUE_DATE_MESSAGE });
  }
  const newAssignee =
    rest.assigneeId && rest.assigneeId !== task.assigneeId
      ? await findAssignee(task.projectId, rest.assigneeId)
      : null;

  const changes: { description: string; oldValue?: string; newValue?: string }[] = [];
  if (newAssignee) {
    changes.push({
      description: "changed the assignee",
      oldValue: task.assignee.user.name,
      newValue: newAssignee.name,
    });
  }
  if (dueDate && dueDate !== oldDueDate) {
    changes.push({
      description: "changed the due date",
      oldValue: formatDate(oldDueDate),
      newValue: formatDate(dueDate),
    });
  }
  if (rest.priority && rest.priority !== task.priority) {
    changes.push({
      description: "changed the priority",
      oldValue: PRIORITY_LABEL[task.priority],
      newValue: PRIORITY_LABEL[rest.priority],
    });
  }
  if (rest.title && rest.title !== task.title) {
    changes.push({ description: "renamed the task", oldValue: task.title, newValue: rest.title });
  }
  if (rest.description && rest.description !== task.description) {
    changes.push({ description: "edited the description" });
  }

  await db.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id: taskId },
      data: { ...rest, ...(dueDate && { dueDate: fromDateString(dueDate) }) },
    });
    await logActivity(
      tx,
      ...changes.map((change) => ({
        ...change,
        userId: actor.id,
        projectId: task.projectId,
        taskId,
        action: "TASK_UPDATED" as const,
      })),
    );
    if (newAssignee) await notifyAssigned(tx, actor, updated);
  });
  return getTask(actor, taskId);
}

export async function changeTaskStatus(
  actor: Actor,
  taskId: string,
  toStatus: TaskStatus,
): Promise<TaskDetail> {
  const task = await requireTaskAccess(actor, taskId);
  const fromStatus = task.status;
  if (!canTransition(fromStatus, toStatus)) {
    throw conflict(
      "INVALID_STATUS_TRANSITION",
      `A task cannot move from ${STATUS_LABEL[fromStatus]} to ${STATUS_LABEL[toStatus]}. The order is To Do, In Progress, Done.`,
    );
  }
  await db.$transaction(async (tx) => {
    // Syarat status lama mencegah dua permintaan bersamaan memindahkan task dua kali.
    const { count } = await tx.task.updateMany({
      where: { id: taskId, status: fromStatus },
      data: { status: toStatus },
    });
    if (count === 0) {
      throw conflict("STATUS_CHANGED", "Someone else just moved this task. Reload the page.");
    }
    await logActivity(tx, {
      userId: actor.id,
      projectId: task.projectId,
      taskId,
      action: "TASK_STATUS_CHANGED",
      description: `moved "${task.title}"`,
      oldValue: STATUS_LABEL[fromStatus],
      newValue: STATUS_LABEL[toStatus],
    });
    await notifyMembers(tx, actor, task.projectId, [task.assigneeId, task.createdById], {
      title: `Task moved to ${STATUS_LABEL[toStatus]}`,
      message: task.title,
      link: `/tasks/${taskId}`,
    });
  });
  return getTask(actor, taskId);
}

export async function deleteTask(actor: Actor, taskId: string): Promise<void> {
  const task = await requireTaskAccess(actor, taskId);
  const files = await db.attachment.findMany({ where: { taskId }, select: { storagePath: true } });
  await db.$transaction(async (tx) => {
    await tx.task.delete({ where: { id: taskId } });
    await logActivity(tx, {
      userId: actor.id,
      projectId: task.projectId,
      action: "TASK_DELETED",
      description: `deleted the task "${task.title}"`,
    });
  });
  await storage.removeAll(files.map((file) => file.storagePath));
}
