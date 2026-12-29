import type { SearchResults } from "@/lib/types";
import type { Actor } from "../permissions";
import { listProjects } from "./projects";
import { listTasks } from "./tasks";

export async function search(actor: Actor, q: string): Promise<SearchResults> {
  if (!q) return { projects: [], tasks: [] };
  const [projects, tasks] = await Promise.all([
    listProjects(actor, { q }, 4),
    listTasks(actor, { q, sort: "newest" }, 6),
  ]);
  return {
    projects: projects.map(({ id, name, shortDescription }) => ({ id, name, shortDescription })),
    tasks: tasks.items.map(({ id, title, status, project }) => ({
      id,
      title,
      status,
      projectName: project.name,
    })),
  };
}
