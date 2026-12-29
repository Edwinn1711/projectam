import type { TeamMember } from "@/lib/types";
import { db } from "../db";
import { type Actor, visibleProjects } from "../permissions";
import { personSelect } from "./activity";

/** Orang yang berbagi project dengan actor. Hanya project yang boleh dilihat actor yang disebut. */
export async function listTeam(actor: Actor, q?: string): Promise<TeamMember[]> {
  const project = visibleProjects(actor);
  const users = await db.user.findMany({
    where: {
      memberships: { some: { project } },
      ...(q && {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      }),
    },
    select: {
      ...personSelect,
      memberships: {
        where: { project },
        select: {
          project: { select: { id: true, name: true } },
          _count: { select: { assignedTasks: { where: { NOT: { status: "DONE" } } } } },
        },
      },
    },
    orderBy: { name: "asc" },
  });
  return users.map(({ memberships, ...user }) => ({
    ...user,
    projects: memberships.map((membership) => membership.project),
    openTasks: memberships.reduce((sum, { _count }) => sum + _count.assignedTasks, 0),
  }));
}
