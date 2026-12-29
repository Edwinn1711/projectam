import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteProject, TransferOwnership } from "@/components/project/project-danger";
import { EditProjectForm } from "@/components/project/project-form";
import { orNotFound } from "@/server/page-data";
import { listMembers } from "@/server/services/members";
import { getProject } from "@/server/services/projects";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Project settings" };

export default async function ProjectSettingsPage({
  params,
}: PageProps<"/projects/[projectId]/settings">) {
  const user = await requireUser();
  const { projectId } = await params;
  const project = await orNotFound(getProject(user, projectId));
  if (!project.canManage) notFound();
  const members = await listMembers(user, projectId);

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="panel p-5">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link href="/projects" className="hover:text-foreground hover:underline">
            Projects
          </Link>{" "}
          /{" "}
          <Link href={`/projects/${projectId}`} className="hover:text-foreground hover:underline">
            {project.name}
          </Link>{" "}
          / Settings
        </nav>
        <h1 className="mt-2 text-2xl font-semibold">Project settings</h1>
      </div>
      <section className="panel p-5">
        <h2 className="mb-4 text-lg font-semibold">Details</h2>
        <EditProjectForm project={project} />
      </section>
      <section className="panel p-5">
        <h2 className="text-lg font-semibold">Owner</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          {project.owner.name} owns this project. The owner manages members and can delete the project.
        </p>
        <TransferOwnership projectId={projectId} members={members} />
      </section>
      <section className="panel p-5">
        <h2 className="text-lg font-semibold">Delete project</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Deletes the project with all its tasks, comments, and files. This cannot be undone.
        </p>
        <DeleteProject project={{ id: project.id, name: project.name }} />
      </section>
    </div>
  );
}
