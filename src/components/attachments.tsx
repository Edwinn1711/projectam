"use client";

import { Download, FileText, ImageIcon, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/confirm-action";
import { FilePicker } from "@/components/file-picker";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import type { AttachmentInfo } from "@/lib/types";
import { formatBytes, MAX_FILES } from "@/lib/upload-rules";

/** uploadPath dikosongkan jika user tidak boleh mengunggah di sini. */
export function Attachments({
  attachments,
  uploadPath,
}: {
  attachments: AttachmentInfo[];
  uploadPath?: string;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);

  async function upload([file]: File[]) {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      await api("POST", uploadPath!, form);
      toast.success(`${file.name} uploaded`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-3">
      {attachments.length === 0 && (
        <p className="text-sm text-muted-foreground">No files attached yet.</p>
      )}
      {attachments.length > 0 && (
        <ul className="grid gap-2">
          {attachments.map((file) => {
            const Icon = file.mimeType.startsWith("image/") ? ImageIcon : FileText;
            return (
              <li key={file.id} className="flex items-center gap-2.5 rounded-xl border py-1.5 pr-1.5 pl-3">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium" title={file.name}>
                    {file.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {formatBytes(file.fileSize)}, from {file.uploadedBy ?? "a deleted user"}
                  </p>
                </div>
                <Button asChild variant="ghost" size="icon-sm" aria-label={`Download ${file.name}`}>
                  <a href={`/api/attachments/${file.id}/download`} download>
                    <Download />
                  </a>
                </Button>
                {file.canDelete && (
                  <ConfirmAction
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        aria-label={`Delete ${file.name}`}
                      >
                        <Trash2 />
                      </Button>
                    }
                    title="Delete this file?"
                    description={`"${file.name}" will be deleted. This cannot be undone.`}
                    confirmLabel="Delete file"
                    successMessage="File deleted"
                    path={`/api/attachments/${file.id}`}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {uploadPath && attachments.length < MAX_FILES && (
        <FilePicker files={[]} onChange={upload} label="Add a file" max={1} disabled={uploading} />
      )}
    </div>
  );
}
