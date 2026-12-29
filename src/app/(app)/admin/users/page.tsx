import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { UserTable } from "@/components/user-table";
import { readFilter, userFilterSchema } from "@/lib/schemas";
import { listUsers } from "@/server/services/users";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Manage users" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  const query = await searchParams;
  const result = await listUsers(user, readFilter(userFilterSchema, query));

  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader title="Manage users" description="Change roles and remove accounts." />
      <div className="panel grid grid-cols-1 gap-4 p-5">
        <FilterBar
          searchLabel="Search by name or email"
          selects={[
            {
              name: "role",
              label: "Role",
              all: "All roles",
              options: [
                { value: "ADMIN", label: "Admin" },
                { value: "MEMBER", label: "Member" },
              ],
            },
            {
              name: "sort",
              label: "Sort by",
              fallback: "name",
              options: [
                { value: "name", label: "Sort: name" },
                { value: "newest", label: "Sort: newest" },
                { value: "oldest", label: "Sort: oldest" },
              ],
            },
          ]}
        />
        {result.items.length === 0 ? (
          <EmptyState title="No user matches">Change the search or the role filter.</EmptyState>
        ) : (
          <>
            <UserTable users={result.items} selfId={user.id} />
            <Pagination {...result} noun="users" path="/admin/users" query={query} />
          </>
        )}
      </div>
    </div>
  );
}
