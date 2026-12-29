"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Member } from "@/lib/types";

export function TransferOwnership({ projectId, members }: { projectId: string; members: Member[] }) {
  const router = useRouter();
  const candidates = members.filter((member) => !member.isOwner);
  const [ownerId, setOwnerId] = useState("");
  const chosen = candidates.find((member) => member.id === ownerId);

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Add another member first, then you can transfer the project to them.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <NativeSelect
        aria-label="New owner"
        value={ownerId}
        onChange={(event) => setOwnerId(event.target.value)}
      >
        <NativeSelectOption value="">Choose the new owner</NativeSelectOption>
        {candidates.map((member) => (
          <NativeSelectOption key={member.id} value={member.id}>
            {member.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <ConfirmAction
        trigger={
          <Button variant="outline" disabled={!chosen}>
            Transfer project
          </Button>
        }
        title={`Transfer this project to ${chosen?.name}?`}
        description="They will manage the project from now on. The current owner stays as a member."
        confirmLabel="Transfer project"
        successMessage="Project transferred"
        method="PATCH"
        path={`/api/projects/${projectId}`}
        body={{ ownerId }}
        // Pemilik lama tidak lagi boleh membuka halaman pengaturan.
        onDone={() => router.replace(`/projects/${projectId}`)}
      />
    </div>
  );
}

export function DeleteProject({ project }: { project: { id: string; name: string } }) {
  const router = useRouter();
  return (
    <ConfirmAction
      trigger={<Button variant="destructive">Delete project</Button>}
      title={`Delete ${project.name}?`}
      description="All its tasks, comments, and files will be deleted. This cannot be undone."
      confirmLabel="Delete project"
      successMessage="Project deleted"
      path={`/api/projects/${project.id}`}
      onDone={() => router.replace("/projects")}
    />
  );
}
