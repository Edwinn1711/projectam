"use client";

import { Avatar } from "radix-ui";
import type { Person } from "@/lib/types";
import { cn } from "@/lib/utils";

// Warna tetap per orang, diturunkan dari ID. Teks putih terbaca di semuanya.
const COLORS = ["#3457d5", "#8a3fb0", "#0b7a75", "#b3471d", "#a82c5f", "#4a6a1f"];

function colorOf(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

export function PersonAvatar({
  person,
  className,
}: {
  person: Pick<Person, "id" | "name" | "image"> | null;
  className?: string;
}) {
  return (
    <Avatar.Root
      title={person?.name ?? "Deleted user"}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted-foreground text-[0.7rem] font-semibold text-white",
        className,
      )}
      style={person ? { backgroundColor: colorOf(person.id) } : undefined}
    >
      {person?.image && (
        <Avatar.Image
          src={person.image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      )}
      <Avatar.Fallback>{person ? initials(person.name) : "?"}</Avatar.Fallback>
    </Avatar.Root>
  );
}

export function AvatarStack({ people, total }: { people: Person[]; total: number }) {
  const shown = people.slice(0, 4);
  return (
    <div className="flex items-center pl-2">
      <span className="sr-only">
        {total} {total === 1 ? "member" : "members"}
      </span>
      {shown.map((person) => (
        <PersonAvatar key={person.id} person={person} className="-ml-2 ring-2 ring-card" />
      ))}
      {total > shown.length && (
        <span aria-hidden="true" className="ml-1.5 text-sm font-medium text-muted-foreground">
          +{total - shown.length}
        </span>
      )}
    </div>
  );
}
