"use client";

import { UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/confirm-action";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api-client";
import { addMemberSchema } from "@/lib/schemas";
import type { Member, Person } from "@/lib/types";

export function AddMemberForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = addMemberSchema.safeParse({ email });
    if (!parsed.success) return setFailure(parsed.error.issues[0].message);
    setFailure(undefined);
    setPending(true);
    try {
      const user = await api<Person>("POST", `/api/projects/${projectId}/members`, parsed.data);
      toast.success(`${user.name} added`);
      setEmail("");
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field id="member-email" label="Add a member by email" error={failure}>
        {(props) => (
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              {...props}
            />
            <Button type="submit" disabled={pending}>
              <UserPlus /> {pending ? "Adding..." : "Add"}
            </Button>
          </div>
        )}
      </Field>
    </form>
  );
}

export function RemoveMemberButton({ projectId, member }: { projectId: string; member: Member }) {
  return (
    <ConfirmAction
      trigger={
        <Button
          variant="ghost"
          size="icon"
          className="text-destructive"
          aria-label={`Remove ${member.name}`}
        >
          <UserMinus />
        </Button>
      }
      title={`Remove ${member.name}?`}
      description="They will no longer see this project, its tasks, or its files."
      confirmLabel="Remove member"
      successMessage={`${member.name} removed`}
      path={`/api/projects/${projectId}/members/${member.id}`}
    />
  );
}
