import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { readFilter, taskFilterSchema } from "@/lib/schemas";
import { listTeam } from "@/server/services/team";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Team members" };

export default async function TeamMembersPage({ searchParams }: PageProps<"/team-members">) {
  const user = await requireUser();
  const { q } = readFilter(taskFilterSchema.pick({ q: true }), await searchParams);
  const team = await listTeam(user, q);
  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader title="Team members" description="People who share a project with you.">
        <FilterBar searchLabel="Search by name or email" />
      </PageHeader>
      {team.length === 0 ? (
        <div className="panel p-5">
          <EmptyState title={q ? "No one matches your search" : "No team members yet"}>
            {q
              ? "Try part of a name or an email address."
              : "Create a project and add people by email. They will be listed here."}
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {team.map((person) => (
            <li key={person.id} className="panel p-5">
              <div className="flex items-center gap-3">
                <PersonAvatar person={person} className="size-11 text-base" />
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">
                    {person.name}
                    {person.id === user.id && " (you)"}
                  </h2>
                  <p className="truncate text-sm text-muted-foreground">{person.email}</p>
                </div>
              </div>
              <p className="mt-4 text-sm">
                <Link
                  href={`/tasks?assigneeId=${person.id}`}
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {person.openTasks} open {person.openTasks === 1 ? "task" : "tasks"}
                </Link>
              </p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {person.projects.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/projects/${project.id}`}
                      className="block rounded-full bg-muted px-3 py-1 text-sm hover:bg-secondary"
                    >
                      {project.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
