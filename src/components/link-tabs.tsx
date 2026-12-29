import Link from "next/link";
import { cn } from "@/lib/utils";

export function LinkTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; label: string; active: boolean; icon?: React.ReactNode }[];
}) {
  return (
    <nav aria-label={label} className="relative -mx-1 flex gap-1 overflow-x-auto px-1">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4",
            tab.active
              ? "bg-secondary text-secondary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {tab.icon}
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
