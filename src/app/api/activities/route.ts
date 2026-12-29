import { z } from "zod";
import { parseQuery } from "@/lib/schemas";
import { withUser } from "@/server/http";
import { listActivities } from "@/server/services/activity";

const querySchema = z.object({
  projectId: z.string().max(64).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const GET = withUser(async ({ user, request }) => {
  const query = parseQuery(querySchema, request.nextUrl.searchParams);
  const { items, ...meta } = await listActivities(user, query);
  return Response.json({ data: items, meta });
});
