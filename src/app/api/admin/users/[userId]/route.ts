import { withUser } from "@/server/http";
import { deleteUser, getUserDetail } from "@/server/services/users";

type Params = { userId: string };

export const GET = withUser<Params>(async ({ user, params }) =>
  Response.json({ data: await getUserDetail(user, params.userId) }),
);

export const DELETE = withUser<Params>(async ({ user, params }) => {
  await deleteUser(user, params.userId);
  return new Response(null, { status: 204 });
});
