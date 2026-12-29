import { withUser } from "@/server/http";
import { deleteComment } from "@/server/services/comments";

export const DELETE = withUser<{ commentId: string }>(async ({ user, params }) => {
  await deleteComment(user, params.commentId);
  return new Response(null, { status: 204 });
});
