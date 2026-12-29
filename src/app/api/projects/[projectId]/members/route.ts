import { addMemberSchema } from "@/lib/schemas";
import { readJson, withUser } from "@/server/http";
import { MEMBER_LOOKUP } from "@/server/rate-limit";
import { addMember, listMembers } from "@/server/services/members";

type Params = { projectId: string };

export const GET = withUser<Params>(async ({ user, params }) =>
  Response.json({ data: await listMembers(user, params.projectId) }),
);

// Dibatasi karena jawabannya menunjukkan apakah sebuah email punya akun.
export const POST = withUser<Params>(
  async ({ user, params, request }) => {
    const { email } = await readJson(request, addMemberSchema);
    return Response.json({ data: await addMember(user, params.projectId, email) }, { status: 201 });
  },
  MEMBER_LOOKUP,
);
