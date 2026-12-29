import { updateRoleSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { requireAdmin } from "@/server/permissions";
import { changeRole } from "@/server/services/users";

export const PATCH = withUser<{ userId: string }>(async ({ user, params, request }) => {
  requireAdmin(user);
  const { role } = await readJson(request, updateRoleSchema);
  return Response.json({ data: await changeRole(user, params.userId, role) });
});
