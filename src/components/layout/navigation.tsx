"use client";

import {
  Activity,
  BriefcaseBusiness,
  CalendarDays,
  CircleHelp,
  FolderLock,
  House,
  ListChecks,
  LogOut,
  type LucideIcon,
  MessageSquare,
  Settings,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon };

const GROUPS: Item[][] = [
  [
    { href: "/dashboard", label: "Home", icon: House },
    { href: "/activities", label: "Activities", icon: Activity },
    { href: "/messages", label: "Messages", icon: MessageSquare },
  ],
  [
    { href: "/tasks", label: "Tasks", icon: ListChecks },
    { href: "/calendar", label: "Calendar", icon: CalendarDays },
    { href: "/team-members", label: "Team Members", icon: Users },
    { href: "/goals", label: "Goals", icon: Target },
  ],
  [
    { href: "/projects?type=official", label: "Official Projects", icon: BriefcaseBusiness },
    { href: "/projects?type=personal", label: "Personal Projects", icon: FolderLock },
  ],
];

const ADMIN_ITEM: Item = { href: "/admin/users", label: "Manage Users", icon: ShieldCheck };
const LAST_GROUP: Item[] = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/help", label: "Help", icon: CircleHelp },
];

const itemClass =
  "flex h-10 items-center gap-3 rounded-xl px-3 text-[0.95rem] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function Navigation({
  isAdmin,
  collapsed = false,
  onNavigate,
}: {
  isAdmin: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const type = useSearchParams().get("type");
  const groups = [...GROUPS, isAdmin ? [ADMIN_ITEM, ...LAST_GROUP] : LAST_GROUP];

  const isActive = (href: string) => {
    const [path, query] = href.split("?");
    if (query) return pathname === path && query === `type=${type}`;
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <nav aria-label="Main" className="flex flex-col">
      {groups.map((group, index) => (
        <ul
          key={group[0].href}
          className={cn("grid gap-0.5 py-2.5", index > 0 && "border-t", index === 0 && "pt-0")}
        >
          {group.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={isActive(href) ? "page" : undefined}
                title={collapsed ? label : undefined}
                className={cn(
                  itemClass,
                  collapsed && "justify-center px-0",
                  isActive(href)
                    ? "bg-secondary font-medium text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-[1.15rem] shrink-0" aria-hidden="true" />
                <span className={cn(collapsed && "sr-only")}>{label}</span>
              </Link>
            </li>
          ))}
          {index === groups.length - 1 && (
            <li>
              <button
                type="button"
                onClick={signOut}
                title={collapsed ? "Log out" : undefined}
                className={cn(
                  itemClass,
                  "w-full text-destructive hover:bg-destructive/10",
                  collapsed && "justify-center px-0",
                )}
              >
                <LogOut className="size-[1.15rem] shrink-0" aria-hidden="true" />
                <span className={cn(collapsed && "sr-only")}>Log out</span>
              </button>
            </li>
          )}
        </ul>
      ))}
    </nav>
  );
}
