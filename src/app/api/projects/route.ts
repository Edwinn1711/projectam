import { createProjectSchema, parseQuery, projectFilterSchema } from "@/lib/schemas";
import { readJsonOrForm, withUser } from "@/server/http";
import { assertWithinLimit, MEMBER_LOOKUP } from "@/server/rate-limit";
import { createProject, listProjects } from "@/server/services/projects";

export const GET = withUser(async ({ user, request }) => {
  const filter = parseQuery(projectFilterSchema, request.nextUrl.searchParams);
  return Response.json({ data: await listProjects(user, filter) });
});

export const POST = withUser(
  async ({ user, request }) => {
    const { input, files } = await readJsonOrForm(request, createProjectSchema, ["memberEmails"]);
    // Tiap email dihitung satu, supaya batas menambah anggota tidak bisa dilewati dari sini.
    const cost = new Set(input.memberEmails).size;
    if (cost > 0) {
      assertWithinLimit(`${MEMBER_LOOKUP.name}:${user.id}`, MEMBER_LOOKUP.perMinute, { cost });
    }
    return Response.json({ data: await createProject(user, input, files) }, { status: 201 });
  },
  { name: "create-project", perMinute: 20 },
);
