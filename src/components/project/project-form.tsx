"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type FieldErrors, useForm, type UseFormRegister } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Field, FormError } from "@/components/field";
import { FilePicker } from "@/components/file-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, errorMessage } from "@/lib/api-client";
import { type ProjectFormInput, type ProjectFormOutput, projectFormSchema } from "@/lib/schemas";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/task-status";
import type { ProjectDetail } from "@/lib/types";

const EMPTY: ProjectFormInput = {
  name: "",
  shortDescription: "",
  description: "",
  priority: "MEDIUM",
  startDate: "",
  dueDate: "",
};

function useProjectForm(defaultValues: ProjectFormInput) {
  return useForm<ProjectFormInput, unknown, ProjectFormOutput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues,
  });
}

type SectionProps = {
  register: UseFormRegister<ProjectFormInput>;
  errors: FieldErrors<ProjectFormInput>;
};

function InfoFields({ register, errors }: SectionProps) {
  return (
    <>
      <Field id="project-name" label="Project title" error={errors.name?.message}>
        {(props) => <Input maxLength={100} {...props} {...register("name")} />}
      </Field>
      <Field id="project-short" label="Short info" error={errors.shortDescription?.message}>
        {(props) => <Input maxLength={160} {...props} {...register("shortDescription")} />}
      </Field>
      <Field id="project-description" label="Description" error={errors.description?.message}>
        {(props) => <Textarea rows={3} {...props} {...register("description")} />}
      </Field>
    </>
  );
}

function PlanFields({ register, errors }: SectionProps) {
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Priority</legend>
        <div className="flex h-10 flex-wrap items-center gap-x-5">
          {PRIORITIES.map((priority) => (
            <label key={priority} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                value={priority}
                className="size-4 accent-primary"
                {...register("priority")}
              />
              {PRIORITY_LABEL[priority]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field id="project-start" label="Start date" error={errors.startDate?.message}>
          {(props) => <Input type="date" {...props} {...register("startDate")} />}
        </Field>
        <Field id="project-due" label="Due date" error={errors.dueDate?.message}>
          {(props) => <Input type="date" {...props} {...register("dueDate")} />}
        </Field>
      </div>
    </>
  );
}

export function CreateProjectForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const [failure, setFailure] = useState<string>();
  const [emails, setEmails] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const { register, handleSubmit, setError, reset, formState } = useProjectForm(EMPTY);
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    setFailure(undefined);
    const form = new FormData();
    for (const [key, value] of Object.entries(values)) form.set(key, value ?? "");
    for (const email of emails) form.append("memberEmails", email);
    for (const file of files) form.append("attachments", file);
    try {
      const project = await api<{ id: string; name: string }>("POST", "/api/projects", form);
      toast.success(`${project.name} created`, {
        action: { label: "Open", onClick: () => router.push(`/projects/${project.id}`) },
      });
      reset();
      setEmails([]);
      setFiles([]);
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
      if (error instanceof ApiError) {
        for (const [name, message] of Object.entries(error.fields)) {
          if (name in values) setError(name as keyof ProjectFormInput, { message });
        }
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormError>{failure}</FormError>
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2 2xl:grid-cols-3">
        <div className="grid content-start gap-4">
          <InfoFields register={register} errors={errors} />
        </div>
        <div className="grid content-start gap-4">
          <EmailPicker emails={emails} onChange={setEmails} />
          <PlanFields register={register} errors={errors} />
        </div>
        <div className="flex flex-col justify-between gap-4 lg:max-2xl:col-span-2">
          <FilePicker files={files} onChange={setFiles} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Now"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function EmailPicker({
  emails,
  onChange,
}: {
  emails: string[];
  onChange: (emails: string[]) => void;
}) {
  const [value, setValue] = useState("");
  const [failure, setFailure] = useState<string>();

  function add() {
    const email = value.trim().toLowerCase();
    if (!z.email().safeParse(email).success) return setFailure("Enter a valid email address");
    setFailure(undefined);
    setValue("");
    if (!emails.includes(email)) onChange([...emails, email]);
  }

  return (
    <div className="grid gap-2">
      <Field
        id="project-members"
        label="Add team member"
        error={failure}
        hint={emails.length === 0 ? "They need a Projectam account first" : undefined}
      >
        {(props) => (
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="name@company.com"
              value={value}
              {...props}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                add();
              }}
            />
            <Button variant="secondary" onClick={add}>
              <Plus /> Add
            </Button>
          </div>
        )}
      </Field>
      {emails.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {emails.map((email) => (
            <li
              key={email}
              className="flex items-center gap-1 rounded-full bg-secondary py-0.5 pr-1 pl-3 text-sm text-secondary-foreground"
            >
              {email}
              <button
                type="button"
                aria-label={`Remove ${email}`}
                onClick={() => onChange(emails.filter((other) => other !== email))}
                className="rounded-full p-1 hover:bg-background"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EditProjectForm({ project }: { project: ProjectDetail }) {
  const router = useRouter();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setError, formState } = useProjectForm({
    name: project.name,
    shortDescription: project.shortDescription,
    description: project.description,
    priority: project.priority,
    startDate: project.startDate ?? "",
    dueDate: project.dueDate ?? "",
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    setFailure(undefined);
    try {
      await api("PATCH", `/api/projects/${project.id}`, values);
      toast.success("Project saved");
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
      if (error instanceof ApiError) {
        for (const [name, message] of Object.entries(error.fields)) {
          if (name in values) setError(name as keyof ProjectFormInput, { message });
        }
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid max-w-xl gap-4">
      <FormError>{failure}</FormError>
      <InfoFields register={register} errors={errors} />
      <PlanFields register={register} errors={errors} />
      <Button type="submit" disabled={isSubmitting} className="justify-self-start">
        {isSubmitting ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}
