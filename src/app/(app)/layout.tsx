import { cookies } from "next/headers";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { SIDEBAR_COOKIE } from "@/lib/preferences";
import { countUnread } from "@/server/services/notifications";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [unread, store] = await Promise.all([countUnread(user), cookies()]);
  return (
    <div className="mx-auto max-w-[110rem] p-3">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <Topbar user={user} unread={unread} />
      <div className="mt-3 flex gap-3">
        <Sidebar
          isAdmin={user.role === "ADMIN"}
          initiallyCollapsed={store.get(SIDEBAR_COOKIE)?.value === "collapsed"}
        />
        <main id="content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
