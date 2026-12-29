import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/filter-bar";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { ProjectCard } from "@/components/project/project-card";
import { Button } from "@/components/ui/button";
import { projectFilterSchema, readFilter } from "@/lib/schemas";
import { listProjects } from "@/server/services/projects";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Projects" };

const TITLES = {
  all: ["Projects", "Every project you own or take part in."],
  official: ["Official projects", "Projects shared by two or more members."],
  personal: ["Personal projects", "Projects with a single member."],
} as const;

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const user = await requireUser();
  const filter = readFilter(projectFilterSchema, await searchParams);
  const projects = await listProjects(user, filter);
  const current = filter.type ?? "all";
  const [title, description] = TITLES[current];

  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader
        title={title}
        description={user.role === "ADMIN" ? "As Admin you see the projects of everyone." : description}
      />
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <LinkTabs
          label="Project type"
          tabs={[
            { href: "/projects", label: "All", active: current === "all" },
            { href: "/projects?type=official", label: "Official", active: current === "official" },
            { href: "/projects?type=personal", label: "Personal", active: current === "personal" },
          ]}
        />
        <FilterBar
          searchLabel="Search projects"
          selects={[
            {
              name: "sort",
              label: "Sort by",
              fallback: "newest",
              options: [
                { value: "newest", label: "Sort: newest" },
                { value: "oldest", label: "Sort: oldest" },
                { value: "due", label: "Sort: due date" },
                { value: "priority", label: "Sort: priority" },
              ],
            },
          ]}
        />
      </div>
      {projects.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <div className="panel p-5">
          {filter.q ? (
            <EmptyState title="No project matches your search">
              Try a shorter word, or clear the search.
            </EmptyState>
          ) : (
            <EmptyState
              title="No projects here yet"
              action={
                <Button asChild>
                  <Link href="/dashboard">Create a project</Link>
                </Button>
              }
            >
              Create a project from the dashboard, then add members and tasks.
            </EmptyState>
          )}
        </div>
      )}
    </div>
  );
}
