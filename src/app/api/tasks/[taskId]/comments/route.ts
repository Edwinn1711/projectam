import { commentSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { addComment, listComments } from "@/server/services/comments";

type Params = { taskId: string };

export const GET = withUser<Params>(async ({ user, params }) =>
  Response.json({ data: await listComments(user, params.taskId) }),
);

export const POST = withUser<Params>(
  async ({ user, params, request }) => {
    const { content } = await readJson(request, commentSchema);
    return Response.json({ data: await addComment(user, params.taskId, content) }, { status: 201 });
  },
  { name: "comment", perMinute: 30 },
);
