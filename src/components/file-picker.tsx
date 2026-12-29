"use client";

import { FileUp, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ACCEPTED_EXTENSIONS,
  checkFile,
  formatBytes,
  MAX_FILES,
  UPLOAD_HINT,
} from "@/lib/upload-rules";
import { cn } from "@/lib/utils";

/** Area pilih atau seret file. Pemeriksaan di sini hanya untuk kenyamanan; server memeriksa ulang. */
export function FilePicker({
  files,
  onChange,
  label = "Attachments (optional)",
  max = MAX_FILES,
  disabled = false,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
  max?: number;
  disabled?: boolean;
}) {
  const id = useId();
  const [failure, setFailure] = useState<string>();
  const [dragging, setDragging] = useState(false);

  function add(list: FileList | null) {
    const added = [...(list ?? [])];
    if (added.length === 0) return;
    const problem =
      added.map(checkFile).find(Boolean) ??
      (files.length + added.length > max ? `You can attach ${max} files at most.` : undefined);
    setFailure(problem);
    if (!problem) onChange([...files, ...added]);
  }

  return (
    <div className="grid gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) add(event.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-input px-4 py-4 text-center text-sm transition-colors has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          dragging ? "border-primary bg-secondary" : "hover:bg-muted",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <FileUp className="size-5 text-primary" aria-hidden="true" />
        <span>
          <span className="font-medium text-primary">{disabled ? "Uploading..." : "Choose a file"}</span>{" "}
          or drop it here
        </span>
        <span className="text-xs text-muted-foreground">{UPLOAD_HINT}</span>
        <input
          type="file"
          multiple={max > 1}
          disabled={disabled}
          accept={ACCEPTED_EXTENSIONS.join(",")}
          aria-labelledby={`${id}-label`}
          className="sr-only"
          onChange={(event) => {
            add(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
      {files.length > 0 && (
        <ul className="grid gap-1.5">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2 rounded-lg bg-muted py-1 pr-1 pl-3 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((other) => other !== file))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
