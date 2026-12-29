"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { Navigation } from "@/components/layout/navigation";
import { savePreference, SIDEBAR_COOKIE } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export function Sidebar({
  isAdmin,
  initiallyCollapsed,
}: {
  isAdmin: boolean;
  initiallyCollapsed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  function toggle() {
    savePreference(SIDEBAR_COOKIE, collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  }

  return (
    <aside
      className={cn(
        "panel sticky top-[5.5rem] hidden max-h-[calc(100dvh-6.5rem)] shrink-0 flex-col self-start overflow-y-auto p-3 transition-[width] duration-200 md:flex",
        collapsed ? "w-16" : "w-56",
      )}
    >
      <Navigation isAdmin={isAdmin} collapsed={collapsed} />
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        className={cn(
          "flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className="size-[1.15rem] shrink-0" aria-hidden="true" />
        <span className={cn(collapsed && "sr-only")}>
          {collapsed ? "Expand sidebar" : "Collapse sidebar"}
        </span>
      </button>
    </aside>
  );
}
