"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Field, FormError } from "@/components/field";
import { FilePicker } from "@/components/file-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, errorMessage } from "@/lib/api-client";
import { today } from "@/lib/dates";
import { PAST_DUE_DATE_MESSAGE, type TaskFormInput, taskFormSchema } from "@/lib/schemas";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/task-status";
import type { Member, ProjectSummary, TaskDetail } from "@/lib/types";

type Option = { id: string; name: string };

export function CreateTaskForm({
  projectId,
  onSaved,
}: {
  projectId?: string;
  onSaved: (task: TaskDetail) => void;
}) {
  const [projects, setProjects] = useState<Option[]>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    api<ProjectSummary[]>("GET", "/api/projects?sort=newest").then(setProjects, (error) =>
      setFailure(errorMessage(error)),
    );
  }, []);

  if (failure) return <FormError>{failure}</FormError>;
  if (!projects) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (projects.length === 0) {
    return (
      <p className="text-muted-foreground">
        You have no project yet. Create a project first, then add tasks to it.
      </p>
    );
  }
  return (
    <TaskForm
      projects={projects}
      defaultValues={{
        projectId: projects.some((project) => project.id === projectId) ? projectId! : projects[0].id,
        title: "",
        description: "",
        assigneeId: "",
        dueDate: "",
        priority: "MEDIUM",
      }}
      onSaved={onSaved}
    />
  );
}

export function EditTaskForm({
  task,
  onSaved,
}: {
  task: TaskDetail;
  onSaved: (task: TaskDetail) => void;
}) {
  return (
    <TaskForm
      taskId={task.id}
      projects={[task.project]}
      defaultValues={{
        projectId: task.project.id,
        title: task.title,
        description: task.description,
        assigneeId: task.assignee.id,
        dueDate: task.dueDate,
        priority: task.priority,
      }}
      onSaved={onSaved}
    />
  );
}

function TaskForm({
  taskId,
  projects,
  defaultValues,
  onSaved,
}: {
  taskId?: string;
  projects: Option[];
  defaultValues: TaskFormInput;
  onSaved: (task: TaskDetail) => void;
}) {
  const [failure, setFailure] = useState<string>();
  const [files, setFiles] = useState<File[]>([]);
  const [loaded, setLoaded] = useState<{ projectId: string; members: Member[] }>();
  const { register, handleSubmit, setError, setValue, getValues, control, formState } =
    useForm<TaskFormInput>({ resolver: zodResolver(taskFormSchema), defaultValues });
  const { errors, isSubmitting } = formState;
  const projectId = useWatch({ control, name: "projectId" });
  const members = loaded?.projectId === projectId ? loaded.members : undefined;

  // Pilihan penanggung jawab mengikuti project yang dipilih.
  useEffect(() => {
    let ignore = false;
    api<Member[]>("GET", `/api/projects/${projectId}/members`).then(
      (result) => {
        if (ignore) return;
        setLoaded({ projectId, members: result });
        const current = getValues("assigneeId") || defaultValues.assigneeId;
        const stays = result.some((member) => member.id === current);
        setValue("assigneeId", stays ? current : result.length === 1 ? result[0].id : "");
      },
      (error) => !ignore && setFailure(errorMessage(error)),
    );
    return () => {
      ignore = true;
    };
  }, [projectId, defaultValues.assigneeId, getValues, setValue]);

  const submit = handleSubmit(async ({ projectId: target, ...values }) => {
    setFailure(undefined);
    if (values.dueDate !== defaultValues.dueDate && values.dueDate < today()) {
      setError("dueDate", { message: PAST_DUE_DATE_MESSAGE }, { shouldFocus: true });
      return;
    }
    try {
      if (taskId) {
        onSaved(await api<TaskDetail>("PATCH", `/api/tasks/${taskId}`, values));
        return;
      }
      const form = new FormData();
      for (const [key, value] of Object.entries(values)) form.set(key, value);
      for (const file of files) form.append("attachments", file);
      onSaved(await api<TaskDetail>("POST", `/api/projects/${target}/tasks`, form));
    } catch (error) {
      setFailure(errorMessage(error));
      if (error instanceof ApiError) {
        for (const [name, message] of Object.entries(error.fields)) {
          if (name in values) setError(name as keyof TaskFormInput, { message });
        }
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormError>{failure}</FormError>
      {!taskId && (
        <Field id="task-project" label="Project" error={errors.projectId?.message}>
          {(props) => (
            <NativeSelect className="w-full" {...props} {...register("projectId")}>
              {projects.map((project) => (
                <NativeSelectOption key={project.id} value={project.id}>
                  {project.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
      <Field id="task-title" label="Task title" error={errors.title?.message}>
        {(props) => <Input maxLength={150} {...props} {...register("title")} />}
      </Field>
      <Field id="task-description" label="Description" error={errors.description?.message}>
        {(props) => <Textarea rows={4} {...props} {...register("description")} />}
      </Field>
      <Field id="task-assignee" label="Assignee" error={errors.assigneeId?.message}>
        {(props) => (
          <NativeSelect
            className="w-full"
            disabled={!members}
            {...props}
            {...register("assigneeId")}
          >
            <NativeSelectOption value="">
              {members ? "Choose a project member" : "Loading members..."}
            </NativeSelectOption>
            {members?.map((member) => (
              <NativeSelectOption key={member.id} value={member.id}>
                {member.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="task-due" label="Due date" error={errors.dueDate?.message}>
          {(props) => (
            <Input
              type="date"
              min={taskId ? undefined : today()}
              {...props}
              {...register("dueDate")}
            />
          )}
        </Field>
        <Field id="task-priority" label="Priority" error={errors.priority?.message}>
          {(props) => (
            <NativeSelect className="w-full" {...props} {...register("priority")}>
              {PRIORITIES.map((priority) => (
                <NativeSelectOption key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      {!taskId && <FilePicker files={files} onChange={setFiles} />}
      <Button type="submit" disabled={isSubmitting || !members} className="sm:justify-self-end">
        {isSubmitting ? "Saving..." : taskId ? "Save changes" : "Create task"}
      </Button>
    </form>
  );
}
