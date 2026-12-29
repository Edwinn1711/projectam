import type { Metadata } from "next";
import { ActivityList } from "@/components/activity-list";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { readFilter, taskFilterSchema } from "@/lib/schemas";
import { listActivities } from "@/server/services/activity";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Activities" };

export default async function ActivitiesPage({ searchParams }: PageProps<"/activities">) {
  const user = await requireUser();
  const query = await searchParams;
  const { page } = readFilter(taskFilterSchema.pick({ page: true }), query);
  const result = await listActivities(user, { page });
  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader
        title="Activities"
        description={
          user.role === "ADMIN"
            ? "Everything that changed, including deleted projects."
            : "Everything that changed in your projects."
        }
      />
      <div className="panel grid grid-cols-1 gap-5 p-5">
        <div className="max-w-3xl">
          <ActivityList activities={result.items} showProject />
        </div>
        {result.total > 0 && (
          <Pagination {...result} noun="activities" path="/activities" query={query} />
        )}
      </div>
    </div>
  );
}
