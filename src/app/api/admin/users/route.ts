import { parseQuery, userFilterSchema } from "@/lib/schemas";
import { withUser } from "@/server/http";
import { requireAdmin } from "@/server/permissions";
import { listUsers } from "@/server/services/users";

export const GET = withUser(async ({ user, request }) => {
  requireAdmin(user);
  const filter = parseQuery(userFilterSchema, request.nextUrl.searchParams);
  const { items, ...meta } = await listUsers(user, filter);
  return Response.json({ data: items, meta });
});
