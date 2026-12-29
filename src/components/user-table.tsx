"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmAction } from "@/components/confirm-action";
import { type Column, DataTable, NARROW_ONLY } from "@/components/data-table";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { Role } from "@/lib/schemas";
import type { UserDetail, UserRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Admin", MEMBER: "Member" };

function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-xs font-medium",
        role === "ADMIN" ? "bg-progress/12 text-progress" : "bg-todo/12 text-todo",
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  );
}

/** Baris ditambah penanda akun sendiri, supaya kolom tidak perlu tahu siapa yang login. */
type Row = UserRow & { isSelf: boolean };

const columns: Column<Row>[] = [
  {
    id: "name",
    header: "User",
    cell: ({ row: { original: user } }) => (
      <div className="flex items-center gap-3">
        <PersonAvatar person={user} className="size-9 text-sm" />
        <div className="wrap-anywhere whitespace-normal">
          <p className="font-medium">
            {user.name}
            {user.isSelf && " (you)"}
          </p>
          <p className="text-muted-foreground">{user.email}</p>
          <p className={cn("mt-1.5", NARROW_ONLY)}>
            <RoleBadge role={user.role} />
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "role",
    header: "Role",
    cell: ({ row }) => <RoleBadge role={row.original.role} />,
  },
  { id: "owned", header: "Owned projects", cell: ({ row }) => row.original.ownedProjects },
  { id: "tasks", header: "Assigned tasks", cell: ({ row }) => row.original.assignedTasks },
  {
    id: "joined",
    header: "Joined",
    cell: ({ row }) => formatDate(row.original.createdAt.slice(0, 10)),
  },
  { id: "actions", header: "Actions", cell: ({ row }) => <UserActions user={row.original} /> },
];

export function UserTable({ users, selfId }: { users: UserRow[]; selfId: string }) {
  const data = users.map((user) => ({ ...user, isSelf: user.id === selfId }));
  return (
    <DataTable
      data={data}
      columns={columns}
      caption="Users"
      // Selain role, isinya juga ada di "View details".
      wideOnly={["role", "owned", "tasks", "joined"]}
    />
  );
}

function UserActions({ user }: { user: Row }) {
  const newRole: Role = user.role === "ADMIN" ? "MEMBER" : "ADMIN";
  // Mencegah menu tertutup sebelum dialog atau laci di dalamnya terbuka.
  const keepOpen = (event: Event) => event.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <UserDetails user={user}>
          <DropdownMenuItem onSelect={keepOpen}>View details</DropdownMenuItem>
        </UserDetails>
        <ConfirmAction
          trigger={
            <DropdownMenuItem onSelect={keepOpen}>Make {ROLE_LABEL[newRole]}</DropdownMenuItem>
          }
          title={`Make ${user.name} ${newRole === "ADMIN" ? "an Admin" : "a Member"}?`}
          description={
            newRole === "ADMIN"
              ? "They will see every project and can change or delete any data."
              : "They will only see the projects they own or take part in."
          }
          confirmLabel={`Make ${ROLE_LABEL[newRole]}`}
          successMessage={`${user.name} is now ${newRole === "ADMIN" ? "an Admin" : "a Member"}`}
          method="PATCH"
          path={`/api/admin/users/${user.id}/role`}
          body={{ role: newRole }}
        />
        {!user.isSelf && (
          <ConfirmAction
            trigger={
              <DropdownMenuItem variant="destructive" onSelect={keepOpen}>
                Delete user
              </DropdownMenuItem>
            }
            title={`Delete ${user.name}?`}
            description="Their account and project memberships will be deleted. This cannot be undone."
            confirmLabel="Delete user"
            successMessage={`${user.name} deleted`}
            path={`/api/admin/users/${user.id}`}
          />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserDetails({ user, children }: { user: Row; children: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className="overflow-y-auto p-6">
        <div>
          <SheetTitle className="text-xl font-semibold">{user.name}</SheetTitle>
          <SheetDescription>{user.email}</SheetDescription>
        </div>
        <DetailContent userId={user.id} />
      </SheetContent>
    </Sheet>
  );
}

const METHOD_LABEL: Record<string, string> = {
  credential: "Email and password",
  google: "Google",
  github: "GitHub",
};

function DetailContent({ userId }: { userId: string }) {
  const [detail, setDetail] = useState<UserDetail>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    api<UserDetail>("GET", `/api/admin/users/${userId}`).then(setDetail, (error) =>
      setFailure(errorMessage(error)),
    );
  }, [userId]);

  if (failure) {
    return (
      <p role="alert" className="text-destructive">
        {failure}
      </p>
    );
  }
  if (!detail) return <Skeleton className="h-48" />;

  const facts: [string, string][] = [
    ["Role", ROLE_LABEL[detail.role]],
    ["Joined", formatDateTime(detail.createdAt)],
    ["Last active", detail.lastActiveAt ? formatDateTime(detail.lastActiveAt) : "Not signed in"],
    ["Signs in with", detail.signInMethods.map((method) => METHOD_LABEL[method] ?? method).join(", ")],
    ["Assigned tasks", String(detail.assignedTasks)],
  ];
  return (
    <>
      <dl className="grid grid-cols-[7rem_1fr] gap-y-3">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="mb-2 font-semibold">Projects</h3>
        {detail.projects.length === 0 ? (
          <p className="text-muted-foreground">Not in any project.</p>
        ) : (
          <ul className="grid gap-2">
            {detail.projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {project.name}
                </Link>
                {project.isOwner && " (owner)"}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
