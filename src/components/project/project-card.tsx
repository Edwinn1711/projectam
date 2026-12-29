import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { AvatarStack } from "@/components/person-avatar";
import { PriorityBadge, ProgressBar } from "@/components/task/task-meta";
import { formatDate } from "@/lib/dates";
import { progressOf, totalTasks } from "@/lib/progress";
import type { ProjectSummary } from "@/lib/types";

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const progress = progressOf(project.taskCounts);
  return (
    <article className="panel relative flex flex-col p-5 transition-shadow hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg leading-snug font-semibold wrap-anywhere">
          <Link
            href={`/projects/${project.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {project.name}
          </Link>
        </h2>
        <PriorityBadge priority={project.priority} />
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
        {project.shortDescription || `Owned by ${project.owner.name}`}
      </p>
      <div className="mt-auto pt-5">
        <div className="mb-1.5 flex justify-between text-sm">
          <span className="text-muted-foreground">
            {project.taskCounts.DONE} of {totalTasks(project.taskCounts)} tasks done
          </span>
          <span className="font-medium">{progress}%</span>
        </div>
        <ProgressBar value={progress} label={`Progress of ${project.name}`} />
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <AvatarStack people={project.members} total={project.memberCount} />
          {project.dueDate && (
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {formatDate(project.dueDate)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
