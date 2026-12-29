import { readSingleFile, withUser } from "@/server/http";
import { addProjectAttachment } from "@/server/services/attachments";

export const POST = withUser<{ projectId: string }>(
  async ({ user, params, request }) => {
    const file = await readSingleFile(request);
    const attachment = await addProjectAttachment(user, params.projectId, file);
    return Response.json({ data: attachment }, { status: 201 });
  },
  { name: "upload", perMinute: 30 },
);
