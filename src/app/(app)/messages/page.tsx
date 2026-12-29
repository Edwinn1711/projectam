import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { Comments } from "@/components/task/comments";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { orNotFound } from "@/server/page-data";
import { listConversations } from "@/server/services/comments";
import { getTask } from "@/server/services/tasks";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  const user = await requireUser();
  const [conversations, { task: requested }] = await Promise.all([
    listConversations(user),
    searchParams,
  ]);
  const selectedId = typeof requested === "string" ? requested : conversations[0]?.taskId;
  const task = selectedId ? await orNotFound(getTask(user, selectedId)) : null;

  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader title="Messages" description="Conversations on the tasks in your projects." />
      {!task ? (
        <div className="panel p-5">
          <EmptyState title="No messages yet">
            Open a task and write the first message. It will show up here.
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[20rem_1fr]">
          <nav aria-label="Conversations" className="panel max-h-[70dvh] overflow-y-auto p-2">
            <ul className="grid grid-cols-1 gap-1">
              {conversations.map((item) => (
                <li key={item.taskId}>
                  <Link
                    href={`/messages?task=${item.taskId}`}
                    aria-current={item.taskId === task.id ? "true" : undefined}
                    className={cn(
                      "flex gap-2.5 rounded-xl px-3 py-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      item.taskId === task.id ? "bg-secondary" : "hover:bg-muted",
                    )}
                  >
                    <PersonAvatar person={item.lastAuthor} className="mt-0.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.title}</span>
                      <span className="block truncate text-muted-foreground">
                        {item.lastMessage}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(item.lastAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <section className="panel min-w-0 p-5">
            <h2 className="text-lg font-semibold wrap-anywhere">
              <Link href={`/tasks/${task.id}`} className="underline-offset-2 hover:underline">
                {task.title}
              </Link>
            </h2>
            <p className="mb-5 text-sm text-muted-foreground">{task.project.name}</p>
            <Comments key={task.id} taskId={task.id} comments={task.comments} />
          </section>
        </div>
      )}
    </div>
  );
}
