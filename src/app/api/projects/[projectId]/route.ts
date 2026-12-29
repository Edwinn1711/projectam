import { updateProjectSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { deleteProject, getProject, updateProject } from "@/server/services/projects";

type Params = { projectId: string };

export const GET = withUser<Params>(async ({ user, params }) =>
  Response.json({ data: await getProject(user, params.projectId) }),
);

export const PATCH = withUser<Params>(async ({ user, params, request }) => {
  const input = await readJson(request, updateProjectSchema);
  return Response.json({ data: await updateProject(user, params.projectId, input) });
});

export const DELETE = withUser<Params>(async ({ user, params }) => {
  await deleteProject(user, params.projectId);
  return new Response(null, { status: 204 });
});
