import type { Prisma } from "@/generated/prisma/client";
import type { AttachmentInfo } from "@/lib/types";
import { MAX_FILES } from "@/lib/upload-rules";
import { db } from "../db";
import { conflict, forbidden, invalid, notFound } from "../errors";
import { type ValidFile, validateFile } from "../files";
import {
  type Actor,
  canRemoveContribution,
  requireAttachmentAccess,
  requireProjectOwner,
  requireTaskAccess,
} from "../permissions";
import { storage, storagePathFor } from "../storage";
import { logActivity } from "./activity";

export async function validateFiles(uploads: File[]): Promise<ValidFile[]> {
  if (uploads.length > MAX_FILES) {
    const message = `You can attach ${MAX_FILES} files at most.`;
    throw invalid(message, { attachments: message });
  }
  return Promise.all(uploads.map(validateFile));
}

export const attachmentData = (file: ValidFile, uploadedById: string) => ({
  uploadedById,
  originalName: file.originalName,
  storedName: file.storedName,
  storagePath: storagePathFor(file.storedName),
  mimeType: file.mimeType,
  fileSize: file.bytes.byteLength,
});

/** Simpan file dulu, baru database. Jika database gagal, file yang sudah tersimpan dibuang. */
export async function withStoredFiles<T>(files: ValidFile[], write: () => Promise<T>): Promise<T> {
  const paths = files.map((file) => storagePathFor(file.storedName));
  try {
    for (const [index, file] of files.entries()) await storage.save(paths[index], file.bytes);
    return await write();
  } catch (error) {
    await storage.removeAll(paths);
    throw error;
  }
}

export const attachmentSelect = {
  id: true,
  originalName: true,
  mimeType: true,
  fileSize: true,
  createdAt: true,
  uploadedById: true,
  uploadedBy: { select: { name: true } },
} as const;

type AttachmentRow = Prisma.AttachmentGetPayload<{ select: typeof attachmentSelect }>;

/** Sengaja tidak menyertakan storedName dan storagePath. */
export const toAttachment = (
  actor: Actor,
  project: { ownerId: string },
  { originalName, uploadedBy, uploadedById, createdAt, ...file }: AttachmentRow,
): AttachmentInfo => ({
  ...file,
  name: originalName,
  uploadedBy: uploadedBy?.name ?? null,
  createdAt: createdAt.toISOString(),
  canDelete: canRemoveContribution(actor, uploadedById, project),
});

export async function addTaskAttachment(actor: Actor, taskId: string, upload: File) {
  const task = await requireTaskAccess(actor, taskId);
  return addAttachment(actor, upload, { taskId }, task.projectId, task.project);
}

export async function addProjectAttachment(actor: Actor, projectId: string, upload: File) {
  const project = await requireProjectOwner(actor, projectId);
  return addAttachment(actor, upload, { projectId }, projectId, project);
}

async function addAttachment(
  actor: Actor,
  upload: File,
  parent: { taskId: string } | { projectId: string },
  projectId: string,
  project: { ownerId: string },
): Promise<AttachmentInfo> {
  const file = await validateFile(upload);
  return withStoredFiles([file], () =>
    db.$transaction(async (tx) => {
      // Kunci baris induk supaya dua unggahan bersamaan tidak melewati batas jumlah.
      if ("taskId" in parent) {
        await tx.$queryRaw`SELECT id FROM tasks WHERE id = ${parent.taskId} FOR UPDATE`;
      } else {
        await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId} FOR UPDATE`;
      }
      if ((await tx.attachment.count({ where: parent })) >= MAX_FILES) {
        throw conflict("TOO_MANY_FILES", `You can attach ${MAX_FILES} files at most.`);
      }
      const row = await tx.attachment.create({
        data: { ...attachmentData(file, actor.id), ...parent },
        select: attachmentSelect,
      });
      await logActivity(tx, {
        userId: actor.id,
        projectId,
        taskId: "taskId" in parent ? parent.taskId : null,
        action: "ATTACHMENT_ADDED",
        description: "attached a file",
        newValue: file.originalName,
      });
      return toAttachment(actor, project, row);
    }),
  );
}

export async function readAttachment(actor: Actor, attachmentId: string) {
  const attachment = await requireAttachmentAccess(actor, attachmentId);
  const bytes = await storage.read(attachment.storagePath);
  if (!bytes) {
    console.error(`File for attachment ${attachment.id} is missing from storage`);
    throw notFound("File");
  }
  return { bytes, name: attachment.originalName, mimeType: attachment.mimeType };
}

export async function deleteAttachment(actor: Actor, attachmentId: string): Promise<void> {
  const attachment = await requireAttachmentAccess(actor, attachmentId);
  if (!canRemoveContribution(actor, attachment.uploadedById, attachment.parent)) {
    throw forbidden("Only the uploader, the project owner, or an Admin can delete this file.");
  }
  await db.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id: attachment.id } });
    await logActivity(tx, {
      userId: actor.id,
      projectId: attachment.parent.id,
      taskId: attachment.taskId,
      action: "ATTACHMENT_DELETED",
      description: "deleted a file",
      oldValue: attachment.originalName,
    });
  });
  await storage.removeAll([attachment.storagePath]);
}
