import { withUser } from "@/server/http";
import { removeMember } from "@/server/services/members";

export const DELETE = withUser<{ projectId: string; userId: string }>(async ({ user, params }) => {
  await removeMember(user, params.projectId, params.userId);
  return new Response(null, { status: 204 });
});
