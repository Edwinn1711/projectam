import { withUser } from "@/server/http";
import { readAttachment } from "@/server/services/attachments";

export const GET = withUser<{ attachmentId: string }>(async ({ user, params }) => {
  const file = await readAttachment(user, params.attachmentId);
  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.mimeType,
      // attachment + nosniff: file selalu diunduh, tidak pernah dijalankan di origin aplikasi.
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeRfc5987(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
