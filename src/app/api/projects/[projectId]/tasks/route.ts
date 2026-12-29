import { createTaskSchema, parseQuery, taskFilterSchema } from "@/lib/schemas";
import { readJsonOrForm, withUser } from "@/server/http";
import { createTask, listProjectTasks } from "@/server/services/tasks";

type Params = { projectId: string };

export const GET = withUser<Params>(async ({ user, params, request }) => {
  const filter = parseQuery(taskFilterSchema, request.nextUrl.searchParams);
  return Response.json({ data: await listProjectTasks(user, params.projectId, filter) });
});

export const POST = withUser<Params>(
  async ({ user, params, request }) => {
    const { input, files } = await readJsonOrForm(request, createTaskSchema);
    const task = await createTask(user, params.projectId, input, files);
    return Response.json({ data: task }, { status: 201 });
  },
  { name: "create-task", perMinute: 60 },
);
