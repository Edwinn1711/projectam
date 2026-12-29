import { updateStatusSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { changeTaskStatus } from "@/server/services/tasks";

export const PATCH = withUser<{ taskId: string }>(async ({ user, params, request }) => {
  const { status } = await readJson(request, updateStatusSchema);
  return Response.json({ data: await changeTaskStatus(user, params.taskId, status) });
});
