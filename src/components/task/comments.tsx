"use client";

import { SendHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/confirm-action";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import type { Comment } from "@/lib/types";

export function Comments({ taskId, comments }: { taskId: string; comments: Comment[] }) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    if (!content.trim() || sending) return;
    setSending(true);
    try {
      await api("POST", `/api/tasks/${taskId}/comments`, { content });
      setContent("");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-4">
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No messages yet. Ask a question or share an update with the team.
        </p>
      ) : (
        <ul className="grid gap-4">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-2.5 text-sm">
              <PersonAvatar person={comment.author} className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{comment.author?.name ?? "Deleted user"}</span>
                  <time dateTime={comment.createdAt} className="text-xs text-muted-foreground">
                    {formatDateTime(comment.createdAt)}
                  </time>
                </div>
                <p className="mt-1 w-fit max-w-full rounded-xl rounded-tl-sm bg-muted px-3 py-2 wrap-anywhere whitespace-pre-wrap">
                  {comment.content}
                </p>
              </div>
              {comment.canDelete && (
                <ConfirmAction
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Delete message"
                    >
                      <Trash2 />
                    </Button>
                  }
                  title="Delete this message?"
                  description="It will disappear for everyone in the project. This cannot be undone."
                  confirmLabel="Delete message"
                  successMessage="Message deleted"
                  path={`/api/comments/${comment.id}`}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Textarea
          rows={1}
          value={content}
          maxLength={2000}
          placeholder="Write a message"
          aria-label="Write a message"
          className="max-h-40 min-h-10"
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            // Enter mengirim, Shift+Enter membuat baris baru.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={sending || !content.trim()}
        >
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}
