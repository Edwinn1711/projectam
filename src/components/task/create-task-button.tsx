"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CreateTaskForm } from "@/components/task/task-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Di halaman project, project itu langsung terpilih di form. */
export function CreateTaskButton(props: React.ComponentProps<typeof Button>) {
  const router = useRouter();
  const { projectId } = useParams<{ projectId?: string }>();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button {...props} />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Create a task</DialogTitle>
          <DialogDescription>New tasks start in To Do.</DialogDescription>
        </DialogHeader>
        <CreateTaskForm
          projectId={projectId}
          onSaved={(task) => {
            setOpen(false);
            toast.success(`Task created in ${task.project.name}`);
            router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
