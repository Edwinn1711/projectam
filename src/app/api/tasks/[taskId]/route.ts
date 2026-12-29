import { updateTaskSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { deleteTask, getTask, updateTask } from "@/server/services/tasks";

type Params = { taskId: string };

export const GET = withUser<Params>(async ({ user, params }) =>
  Response.json({ data: await getTask(user, params.taskId) }),
);

export const PATCH = withUser<Params>(async ({ user, params, request }) => {
  const input = await readJson(request, updateTaskSchema);
  return Response.json({ data: await updateTask(user, params.taskId, input) });
});

export const DELETE = withUser<Params>(async ({ user, params }) => {
  await deleteTask(user, params.taskId);
  return new Response(null, { status: 204 });
});
