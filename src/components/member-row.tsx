import { PersonAvatar } from "@/components/person-avatar";
import type { Member } from "@/lib/types";

export function MemberRow({ member, children }: { member: Member; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <PersonAvatar person={member} className="size-9 text-sm" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <span className="truncate">{member.name}</span>
          {member.isOwner && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
              Owner
            </span>
          )}
        </p>
        <p className="truncate text-muted-foreground">
          {member.email}, {member.taskCount} {member.taskCount === 1 ? "task" : "tasks"}
        </p>
      </div>
      {children}
    </li>
  );
}
