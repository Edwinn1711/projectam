import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { fromDateString, toDateString } from "@/lib/dates";
import {
  type createProjectSchema,
  DATE_ORDER_MESSAGE,
  type ProjectFilter,
  type updateProjectSchema,
} from "@/lib/schemas";
import type { ProjectDetail, ProjectSummary, TaskCounts } from "@/lib/types";
import { db } from "../db";
import { conflict, invalid } from "../errors";
import {
  type Actor,
  canManageProject,
  requireProjectMember,
  requireProjectOwner,
  visibleProjects,
} from "../permissions";
import { storage } from "../storage";
import { logActivity, personSelect } from "./activity";
import {
  attachmentData,
  attachmentSelect,
  toAttachment,
  validateFiles,
  withStoredFiles,
} from "./attachments";
import { notifyMembers } from "./notifications";

const summarySelect = {
  id: true,
  name: true,
  shortDescription: true,
  priority: true,
  startDate: true,
  dueDate: true,
  createdAt: true,
  owner: { select: personSelect },
  members: { select: { user: { select: personSelect } }, orderBy: { joinedAt: "asc" }, take: 5 },
  _count: { select: { members: true } },
} satisfies Prisma.ProjectSelect;

type SummaryRow = Prisma.ProjectGetPayload<{ select: typeof summarySelect }>;

const dateOrNull = (value: Date | null) => (value ? toDateString(value) : null);

const toSummary = (
  { _count, createdAt, startDate, dueDate, members, ...project }: SummaryRow,
  taskCounts: TaskCounts,
): ProjectSummary => ({
  ...project,
  startDate: dateOrNull(startDate),
  dueDate: dateOrNull(dueDate),
  createdAt: createdAt.toISOString(),
  members: members.map((member) => member.user),
  memberCount: _count.members,
  taskCounts,
});

async function countTasks(projectIds: string[]) {
  const groups = await db.task.groupBy({
    by: ["projectId", "status"],
    where: { projectId: { in: projectIds } },
    _count: true,
  });
  const counts = new Map<string, TaskCounts>(
    projectIds.map((id) => [id, { TODO: 0, IN_PROGRESS: 0, DONE: 0 }]),
  );
  for (const group of groups) counts.get(group.projectId)![group.status] = group._count;
  return counts;
}

const ORDER_BY: Record<ProjectFilter["sort"], Prisma.ProjectOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }],
  oldest: [{ createdAt: "asc" }],
  due: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  priority: [{ priority: "desc" }, { createdAt: "desc" }],
};

export async function listProjects(
  actor: Actor,
  filter: Partial<ProjectFilter> = {},
  take?: number,
): Promise<ProjectSummary[]> {
  const rows = await db.project.findMany({
    where: {
      AND: [
        visibleProjects(actor),
        filter.q
          ? {
              OR: [
                { name: { contains: filter.q, mode: "insensitive" } },
                { shortDescription: { contains: filter.q, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    select: summarySelect,
    orderBy: ORDER_BY[filter.sort ?? "newest"],
    take,
  });
  // Personal: hanya satu anggota. Official: dikerjakan lebih dari satu orang.
  const projects = rows.filter(
    ({ _count }) =>
      !filter.type || (filter.type === "personal" ? _count.members === 1 : _count.members > 1),
  );
  const counts = await countTasks(projects.map((project) => project.id));
  return projects.map((project) => toSummary(project, counts.get(project.id)!));
}

export async function getProject(actor: Actor, projectId: string): Promise<ProjectDetail> {
  const access = await requireProjectMember(actor, projectId);
  const [{ attachments, description, ...project }, counts] = await Promise.all([
    db.project.findUniqueOrThrow({
      where: { id: projectId },
      select: {
        ...summarySelect,
        description: true,
        attachments: { select: attachmentSelect, orderBy: { createdAt: "asc" } },
      },
    }),
    countTasks([projectId]),
  ]);
  return {
    ...toSummary(project, counts.get(projectId)!),
    description,
    canManage: canManageProject(actor, access),
    attachments: attachments.map((file) => toAttachment(actor, access, file)),
  };
}

export async function createProject(
  actor: Actor,
  input: z.infer<typeof createProjectSchema>,
  uploads: File[] = [],
): Promise<{ id: string; name: string }> {
  const { memberEmails, startDate, dueDate, ...fields } = input;
  const emails = [...new Set(memberEmails)];
  const invited = await db.user.findMany({
    where: { email: { in: emails } },
    select: { id: true, name: true, email: true },
  });
  const missing = emails.filter((email) => !invited.some((user) => user.email === email));
  if (missing.length > 0) {
    const message = `No account uses ${missing.join(", ")}. Ask them to register first.`;
    throw invalid(message, { memberEmails: message });
  }
  const files = await validateFiles(uploads);
  const others = invited.filter((user) => user.id !== actor.id);

  return withStoredFiles(files, () =>
    db.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          ...fields,
          startDate: startDate && fromDateString(startDate),
          dueDate: dueDate && fromDateString(dueDate),
          ownerId: actor.id,
          // Owner langsung menjadi anggota, jadi tidak ada project tanpa anggota.
          members: { create: [actor, ...others].map((user) => ({ userId: user.id })) },
          attachments: { create: files.map((file) => attachmentData(file, actor.id)) },
        },
        select: { id: true, name: true },
      });
      const base = { userId: actor.id, projectId: project.id };
      await logActivity(
        tx,
        { ...base, action: "PROJECT_CREATED", description: `created the project "${project.name}"` },
        ...others.map((user) => ({
          ...base,
          action: "MEMBER_ADDED" as const,
          description: `added ${user.name} to the project`,
        })),
      );
      await notifyAdded(tx, actor, project, others.map((user) => user.id));
      return project;
    }),
  );
}

export const notifyAdded = (
  tx: Prisma.TransactionClient,
  actor: Actor,
  project: { id: string; name: string },
  userIds: string[],
) =>
  notifyMembers(tx, actor, project.id, userIds, {
    title: "Added to a project",
    message: `You are now a member of ${project.name}.`,
    link: `/projects/${project.id}`,
  });

export async function updateProject(
  actor: Actor,
  projectId: string,
  input: z.infer<typeof updateProjectSchema>,
): Promise<ProjectDetail> {
  const project = await requireProjectOwner(actor, projectId);
  const { startDate, dueDate, ownerId, ...fields } = input;

  const start = startDate === undefined ? dateOrNull(project.startDate) : startDate;
  const due = dueDate === undefined ? dateOrNull(project.dueDate) : dueDate;
  if (start && due && due < start) {
    throw invalid(DATE_ORDER_MESSAGE, { dueDate: DATE_ORDER_MESSAGE });
  }
  const newOwner =
    ownerId && ownerId !== project.ownerId
      ? await db.projectMember.findUnique({
          where: { projectId_userId: { projectId, userId: ownerId } },
          select: { user: { select: { id: true, name: true } } },
        })
      : undefined;
  if (newOwner === null) {
    throw conflict("NOT_A_MEMBER", "The new owner must already be a member of this project.");
  }

  await db.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: {
        ...fields,
        startDate: startDate && fromDateString(startDate),
        dueDate: dueDate && fromDateString(dueDate),
        ownerId: newOwner?.user.id,
      },
    });
    const base = { userId: actor.id, projectId };
    if (newOwner) {
      await logActivity(tx, {
        ...base,
        action: "OWNER_CHANGED",
        description: "transferred the project",
        newValue: newOwner.user.name,
      });
      await notifyMembers(tx, actor, projectId, [newOwner.user.id], {
        title: "You own a project",
        message: `You are now the owner of ${project.name}.`,
        link: `/projects/${projectId}`,
      });
    }
    if (Object.keys(fields).length > 0 || startDate !== undefined || dueDate !== undefined) {
      await logActivity(tx, {
        ...base,
        action: "PROJECT_UPDATED",
        description: "updated the project details",
      });
    }
  });
  // Owner yang baru mengalihkan project tetap anggota, jadi masih boleh membacanya.
  return getProject(actor, projectId);
}

export async function deleteProject(actor: Actor, projectId: string): Promise<void> {
  const project = await requireProjectOwner(actor, projectId);
  const files = await db.attachment.findMany({
    where: { OR: [{ projectId }, { task: { projectId } }] },
    select: { storagePath: true },
  });
  await db.$transaction(async (tx) => {
    await tx.project.delete({ where: { id: projectId } });
    await logActivity(tx, {
      userId: actor.id,
      action: "PROJECT_DELETED",
      description: `deleted the project "${project.name}"`,
    });
  });
  await storage.removeAll(files.map((file) => file.storagePath));
}
