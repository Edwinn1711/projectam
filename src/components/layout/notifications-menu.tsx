"use client";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage } from "@/lib/api-client";
import { timeAgo } from "@/lib/dates";
import type { NotificationInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

export function NotificationsMenu({ unread }: { unread: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationInfo[]>();
  const [failure, setFailure] = useState<string>();

  async function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) return;
    setFailure(undefined);
    try {
      setItems((await api<{ items: NotificationInfo[] }>("GET", "/api/notifications")).items);
    } catch (error) {
      setFailure(errorMessage(error));
    }
  }

  async function markAllRead() {
    try {
      await api("PATCH", "/api/notifications");
      setItems((current) => current?.map((item) => ({ ...item, isRead: true })));
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function openItem(item: NotificationInfo) {
    setOpen(false);
    if (item.link) router.push(item.link);
    if (item.isRead) return;
    try {
      await api("PATCH", `/api/notifications/${item.id}`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[0.65rem] font-semibold text-white dark:text-on-status">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex h-12 items-center justify-between border-b px-4">
          <h2 className="font-semibold">Notifications</h2>
          {items?.some((item) => !item.isRead) && (
            <Button variant="link" size="sm" className="px-0" onClick={markAllRead}>
              Mark all as read
            </Button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {failure ? (
            <p role="alert" className="p-4 text-sm text-destructive">
              {failure}
            </p>
          ) : !items ? (
            <div className="grid gap-3 p-4" aria-busy="true">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : items.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Nothing yet. New tasks, comments, and status changes show up here.
            </p>
          ) : (
            <ul className="divide-y">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex w-full gap-3 px-4 py-3 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        item.isRead ? "bg-transparent" : "bg-primary",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      {!item.isRead && <span className="sr-only">Unread. </span>}
                      <span className="block font-medium">{item.title}</span>
                      <span className="line-clamp-2 text-muted-foreground">{item.message}</span>
                      <span className="text-xs text-muted-foreground">{timeAgo(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
