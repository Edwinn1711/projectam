import type { Role } from "@/lib/schemas";
import { db } from "./db";
import { forbidden, notFound } from "./errors";

export type Actor = { id: string; role: Role };

export const isAdmin = (actor: Actor) => actor.role === "ADMIN";

export function requireAdmin(actor: Actor) {
  if (!isAdmin(actor)) throw forbidden("Only an Admin can do this.");
}

/** Filter Prisma: Admin melihat semua project, Member hanya yang diikutinya. */
export function visibleProjects(actor: Actor) {
  return isAdmin(actor) ? {} : { members: { some: { userId: actor.id } } };
}

export const canManageProject = (actor: Actor, project: { ownerId: string }) =>
  isAdmin(actor) || project.ownerId === actor.id;

/**
 * Memastikan project boleh dilihat actor.
 * Bukan anggota mendapat 404, bukan 403, supaya ID project orang lain tidak bisa ditebak.
 */
export async function requireProjectMember(actor: Actor, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, ...visibleProjects(actor) },
  });
  if (!project) throw notFound("Project");
  return project;
}

/** Kelola anggota, ubah, dan hapus project: hanya owner atau Admin. */
export async function requireProjectOwner(actor: Actor, projectId: string) {
  const project = await requireProjectMember(actor, projectId);
  if (!canManageProject(actor, project)) {
    throw forbidden("Only the project owner or an Admin can do this.");
  }
  return project;
}

/** Task mengikuti akses project induknya. */
export async function requireTaskAccess(actor: Actor, taskId: string) {
  const task = await db.task.findFirst({
    where: { id: taskId, project: visibleProjects(actor) },
    include: {
      project: { select: { ownerId: true, name: true } },
      assignee: { select: { user: { select: { name: true } } } },
    },
  });
  if (!task) throw notFound("Task");
  return task;
}

export async function requireAttachmentAccess(actor: Actor, attachmentId: string) {
  const project = visibleProjects(actor);
  const attachment = await db.attachment.findFirst({
    where: { id: attachmentId, OR: [{ project }, { task: { project } }] },
    include: {
      project: { select: { id: true, ownerId: true } },
      task: { select: { project: { select: { id: true, ownerId: true } } } },
    },
  });
  // CHECK di database menjamin salah satunya selalu ada.
  const parent = attachment?.project ?? attachment?.task?.project;
  if (!attachment || !parent) throw notFound("Attachment");
  return { ...attachment, parent };
}

/** Lampiran dan komentar dihapus oleh pembuatnya, owner project, atau Admin. */
export const canRemoveContribution = (
  actor: Actor,
  authorId: string | null,
  project: { ownerId: string },
) => authorId === actor.id || canManageProject(actor, project);
