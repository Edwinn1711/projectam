import { readSingleFile, withUser } from "@/server/http";
import { addTaskAttachment } from "@/server/services/attachments";

export const POST = withUser<{ taskId: string }>(
  async ({ user, params, request }) => {
    const file = await readSingleFile(request);
    const attachment = await addTaskAttachment(user, params.taskId, file);
    return Response.json({ data: attachment }, { status: 201 });
  },
  { name: "upload", perMinute: 30 },
);
