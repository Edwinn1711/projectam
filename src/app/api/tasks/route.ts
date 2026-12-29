import { parseQuery, taskFilterSchema } from "@/lib/schemas";
import { withUser } from "@/server/http";
import { listTasks } from "@/server/services/tasks";

export const GET = withUser(async ({ user, request }) => {
  const filter = parseQuery(taskFilterSchema, request.nextUrl.searchParams);
  const { items, ...meta } = await listTasks(user, filter);
  return Response.json({ data: items, meta });
});
