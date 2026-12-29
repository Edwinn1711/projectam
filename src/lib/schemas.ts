import { z } from "zod";
import { today } from "./dates";
import { PRIORITIES, TASK_STATUSES } from "./task-status";

// Skema ini dipakai dua kali: form di browser dan validasi ulang di server.

export const ROLES = ["MEMBER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const id = z.string().min(1).max(64);

// ---------- Akun ----------

const name = z.string().trim().min(1, "Name is required").max(80, "Name can be at most 80 characters");

/** bcrypt hanya membaca 72 byte pertama, jadi password yang lebih panjang ditolak. */
export const MAX_PASSWORD_BYTES = 72;
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine(
    (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
    "Password is too long (72 bytes at most)",
  );

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean(),
});

export const registerSchema = z
  .object({ name, email, password: newPassword, confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const profileSchema = z.object({ name });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword,
});

// ---------- Project ----------

const optionalDate = z
  .union([z.iso.date("Enter a valid date"), z.literal("")])
  .nullish()
  .transform((value) => value || null);

const projectFields = {
  name: z
    .string()
    .trim()
    .min(1, "Project title is required")
    .max(100, "Title can be at most 100 characters"),
  shortDescription: z.string().trim().max(160, "Short info can be at most 160 characters"),
  description: z.string().trim().max(5000, "Description can be at most 5000 characters"),
  priority: z.enum(PRIORITIES, "Choose a priority"),
  startDate: optionalDate,
  dueDate: optionalDate,
};

export const DATE_ORDER_MESSAGE = "Due date must be on or after the start date";
const datesInOrder = (value: { startDate?: string | null; dueDate?: string | null }) =>
  !value.startDate || !value.dueDate || value.startDate <= value.dueDate;
const dateOrderIssue = { path: ["dueDate"], message: DATE_ORDER_MESSAGE };

export const projectFormSchema = z.object(projectFields).refine(datesInOrder, dateOrderIssue);

export const createProjectSchema = z
  .strictObject({
    ...projectFields,
    shortDescription: projectFields.shortDescription.default(""),
    description: projectFields.description.default(""),
    priority: projectFields.priority.default("MEDIUM"),
    memberEmails: z.array(email).max(20, "Add at most 20 members at once").default([]),
  })
  .refine(datesInOrder, dateOrderIssue);

const NO_CHANGES = "No changes were sent";

export const updateProjectSchema = z
  .strictObject({
    name: projectFields.name.optional(),
    shortDescription: projectFields.shortDescription.optional(),
    description: projectFields.description.optional(),
    priority: projectFields.priority.optional(),
    // undefined berarti tidak diubah, null berarti dikosongkan.
    startDate: z.iso.date("Enter a valid date").nullable().optional(),
    dueDate: z.iso.date("Enter a valid date").nullable().optional(),
    ownerId: id.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, NO_CHANGES);

export const addMemberSchema = z.object({ email });

// ---------- Task ----------

const taskFields = {
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(150, "Title can be at most 150 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(5000, "Description can be at most 5000 characters"),
  assigneeId: z.string().min(1, "Choose an assignee").max(64),
  dueDate: z.iso.date("Due date is required"),
  priority: z.enum(PRIORITIES, "Choose a priority"),
};

export const PAST_DUE_DATE_MESSAGE = "Due date cannot be earlier than today";

export const taskFormSchema = z.object({
  ...taskFields,
  projectId: z.string().min(1, "Choose a project"),
});

export const createTaskSchema = z.strictObject({
  ...taskFields,
  dueDate: taskFields.dueDate.refine((value) => value >= today(), PAST_DUE_DATE_MESSAGE),
});

// Status sengaja tidak ada di sini. Perpindahan status hanya lewat endpoint status.
// Aturan tenggat dicek di service, karena hanya berlaku jika tanggalnya diubah.
export const updateTaskSchema = z
  .strictObject(taskFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, NO_CHANGES);

export const updateStatusSchema = z.strictObject({ status: z.enum(TASK_STATUSES) });

export const commentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Write a comment first")
    .max(2000, "Comment can be at most 2000 characters"),
});

// ---------- Pencarian, filter, urutan ----------

export const DUE_FILTERS = ["overdue", "today", "week"] as const;
export const TASK_SORTS = ["due", "newest", "oldest", "priority"] as const;
export const PROJECT_SORTS = ["newest", "oldest", "due", "priority"] as const;
export const USER_SORTS = ["name", "newest", "oldest"] as const;

const q = z.string().trim().max(100).optional();
const page = z.coerce.number().int().min(1).max(10_000).default(1);

export const taskFilterSchema = z.object({
  q,
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assigneeId: id.optional(),
  projectId: id.optional(),
  due: z.enum(DUE_FILTERS).optional(),
  sort: z.enum(TASK_SORTS).default("due"),
  page,
});

export const projectFilterSchema = z.object({
  q,
  type: z.enum(["official", "personal"]).optional(),
  sort: z.enum(PROJECT_SORTS).default("newest"),
});

export const userFilterSchema = z.object({
  q,
  role: z.enum(ROLES).optional(),
  sort: z.enum(USER_SORTS).default("name"),
  page,
});

type Query = Record<string, string | string[] | undefined>;

/** Untuk API: nilai yang tidak dikenal ditolak dengan 422. Nilai kosong dianggap tidak diisi. */
export function parseQuery<T extends z.ZodType>(schema: T, params: URLSearchParams): z.infer<T> {
  return schema.parse(Object.fromEntries([...params].filter(([, value]) => value)));
}

/** Untuk halaman: nilai yang tidak dikenal di URL diabaikan, bukan membuat halaman error. */
export function readFilter<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  query: Query,
): z.infer<z.ZodObject<T>> {
  const valid: Query = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    const value = query[key];
    if (value && (field as z.ZodType).safeParse(value).success) valid[key] = value;
  }
  return schema.parse(valid);
}

export const updateRoleSchema = z.strictObject({ role: z.enum(ROLES) });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ProjectFormInput = z.input<typeof projectFormSchema>;
export type ProjectFormOutput = z.output<typeof projectFormSchema>;
export type TaskFormInput = z.infer<typeof taskFormSchema>;
export type TaskFilter = z.infer<typeof taskFilterSchema>;
export type ProjectFilter = z.infer<typeof projectFilterSchema>;
export type UserFilter = z.infer<typeof userFilterSchema>;
