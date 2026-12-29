import type { Member } from "@/lib/types";
import { db } from "../db";
import { conflict, invalid, notFound } from "../errors";
import { type Actor, requireProjectMember, requireProjectOwner } from "../permissions";
import { logActivity, personSelect } from "./activity";
import { notifyAdded } from "./projects";

export async function listMembers(actor: Actor, projectId: string): Promise<Member[]> {
  const project = await requireProjectMember(actor, projectId);
  const members = await db.projectMember.findMany({
    where: { projectId },
    select: {
      joinedAt: true,
      user: { select: personSelect },
      _count: { select: { assignedTasks: true } },
    },
    orderBy: { joinedAt: "asc" },
  });
  return members.map((member) => ({
    ...member.user,
    isOwner: member.user.id === project.ownerId,
    joinedAt: member.joinedAt.toISOString(),
    taskCount: member._count.assignedTasks,
  }));
}

export async function addMember(actor: Actor, projectId: string, email: string) {
  const project = await requireProjectOwner(actor, projectId);
  const user = await db.user.findUnique({ where: { email }, select: personSelect });
  if (!user) {
    const message = "No account uses this email. Ask them to register first.";
    throw invalid(message, { email: message });
  }
  const existing = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
  });
  if (existing) throw conflict("ALREADY_MEMBER", `${user.name} is already a member of this project.`);

  await db.$transaction(async (tx) => {
    await tx.projectMember.create({ data: { projectId, userId: user.id } });
    await logActivity(tx, {
      userId: actor.id,
      projectId,
      action: "MEMBER_ADDED",
      description: `added ${user.name} to the project`,
    });
    await notifyAdded(tx, actor, project, [user.id]);
  });
  return user;
}

export async function removeMember(actor: Actor, projectId: string, userId: string): Promise<void> {
  const project = await requireProjectOwner(actor, projectId);
  if (project.ownerId === userId) {
    throw conflict("OWNER_CANNOT_LEAVE", "The owner cannot be removed. Transfer ownership first.");
  }
  const member = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { user: { select: { name: true } }, _count: { select: { assignedTasks: true } } },
  });
  if (!member) throw notFound("Member");
  if (member._count.assignedTasks > 0) {
    throw conflict(
      "MEMBER_HAS_TASKS",
      `${member.user.name} is still assigned to ${member._count.assignedTasks} task(s). Reassign them first.`,
    );
  }
  await db.$transaction(async (tx) => {
    await tx.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    await logActivity(tx, {
      userId: actor.id,
      projectId,
      action: "MEMBER_REMOVED",
      description: `removed ${member.user.name} from the project`,
    });
  });
}
