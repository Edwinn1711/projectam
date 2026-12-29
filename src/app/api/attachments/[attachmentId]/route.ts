import { withUser } from "@/server/http";
import { deleteAttachment } from "@/server/services/attachments";

export const DELETE = withUser<{ attachmentId: string }>(async ({ user, params }) => {
  await deleteAttachment(user, params.attachmentId);
  return new Response(null, { status: 204 });
});
