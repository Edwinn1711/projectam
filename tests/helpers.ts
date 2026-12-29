import { zipSync } from "fflate";
import { today } from "@/lib/dates";
import { createProjectSchema, type Role } from "@/lib/schemas";
import { db } from "@/server/db";
import { createProject } from "@/server/services/projects";
import { createTask } from "@/server/services/tasks";

export async function resetDatabase() {
  await db.$executeRaw`TRUNCATE users, sessions, accounts, verifications, projects,
    project_members, tasks, attachments, task_comments, activity_logs, notifications CASCADE`;
}

export async function makeUser(name: string, role: Role = "MEMBER") {
  const user = await db.user.create({ data: { name, email: `${name}@test.local`, role } });
  return { id: user.id, role, email: user.email };
}

/** Owner dan member ada di project. Outsider user biasa yang tidak ikut. */
export async function makeWorld() {
  await resetDatabase();
  const [admin, owner, member, outsider] = await Promise.all([
    makeUser("admin", "ADMIN"),
    makeUser("owner"),
    makeUser("member"),
    makeUser("outsider"),
  ]);
  const project = await createProject(owner, projectInput());
  await db.projectMember.create({ data: { projectId: project.id, userId: member.id } });
  const task = await createTask(owner, project.id, taskInput(owner.id));
  return { admin, owner, member, outsider, project, task };
}

export const projectInput = (extra = {}) => createProjectSchema.parse({ name: "Project", ...extra });

export const taskInput = (assigneeId: string) => ({
  title: "Task",
  description: "Deskripsi",
  priority: "MEDIUM" as const,
  dueDate: today(),
  assigneeId,
});

export const pdf = (name = "dokumen.pdf", size = 100) => {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode("%PDF-1.4"));
  return new File([bytes], name);
};

export const docx = (name = "surat.docx") =>
  new File(
    [
      new Uint8Array(
        zipSync({ "[Content_Types].xml": new Uint8Array(1), "word/document.xml": new Uint8Array(1) }),
      ),
    ],
    name,
  );
