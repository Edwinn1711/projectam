import Link from "next/link";
import { PersonAvatar } from "@/components/person-avatar";
import { formatDateTime } from "@/lib/dates";
import type { Activity } from "@/lib/types";

export function ActivityList({
  activities,
  showProject = false,
}: {
  activities: Activity[];
  showProject?: boolean;
}) {
  if (activities.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No activity yet. Changes to projects and tasks are recorded here.
      </p>
    );
  }
  return (
    <ul className="grid gap-4">
      {activities.map((activity) => (
        <li key={activity.id} className="flex gap-2.5 text-sm">
          <PersonAvatar person={activity.actor} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p>
              <span className="font-medium">{activity.actor?.name ?? "Deleted user"}</span>{" "}
              {activity.description}
              {activity.oldValue && (
                <>
                  {" "}
                  <s className="text-muted-foreground">{activity.oldValue}</s>
                </>
              )}
              {activity.newValue && <span className="font-medium"> {activity.newValue}</span>}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
              <time dateTime={activity.createdAt}>{formatDateTime(activity.createdAt)}</time>
              {showProject && activity.project && (
                <Link
                  href={
                    activity.task
                      ? `/tasks/${activity.task.id}`
                      : `/projects/${activity.project.id}`
                  }
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {activity.project.name}
                </Link>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
