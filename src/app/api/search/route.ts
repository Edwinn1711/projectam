import { withUser } from "@/server/http";
import { search } from "@/server/services/search";

export const GET = withUser(
  async ({ user, request }) => {
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    return Response.json({ data: await search(user, q) });
  },
  { name: "search", perMinute: 120 },
);
