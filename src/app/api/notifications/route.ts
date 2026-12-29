import { withUser } from "@/server/http";
import { listNotifications, markAllRead } from "@/server/services/notifications";

export const GET = withUser(async ({ user }) =>
  Response.json({ data: await listNotifications(user) }),
);

/** Menandai semua notifikasi milik user sudah dibaca. */
export const PATCH = withUser(async ({ user }) => {
  await markAllRead(user);
  return new Response(null, { status: 204 });
});
