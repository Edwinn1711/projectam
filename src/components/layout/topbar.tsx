import { Plus } from "lucide-react";
import { GlobalSearch } from "@/components/layout/global-search";
import { Logo } from "@/components/layout/logo";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { CreateTaskButton } from "@/components/task/create-task-button";
import type { Role } from "@/lib/schemas";
import type { Person } from "@/lib/types";

export function Topbar({ user, unread }: { user: Person & { role: Role }; unread: number }) {
  return (
    <header className="panel sticky top-3 z-30 flex flex-wrap items-center gap-x-2 gap-y-2 px-4 sm:gap-x-3 py-2.5 md:h-16 md:flex-nowrap md:py-0">
      <MobileNavigation isAdmin={user.role === "ADMIN"} />
      <Logo className="max-sm:[&>span]:hidden md:w-52" />
      <div className="order-last w-full md:order-none md:flex-1">
        <GlobalSearch />
      </div>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <CreateTaskButton variant="outline" className="border-primary text-primary">
          <Plus /> <span className="max-sm:sr-only">Create Task</span>
        </CreateTaskButton>
        <ThemeToggle />
        <NotificationsMenu unread={unread} />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
