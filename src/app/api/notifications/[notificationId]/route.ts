import { withUser } from "@/server/http";
import { markRead } from "@/server/services/notifications";

export const PATCH = withUser<{ notificationId: string }>(async ({ user, params }) => {
  await markRead(user, params.notificationId);
  return new Response(null, { status: 204 });
});
