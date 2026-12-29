import type { Role } from "./schemas";
import type { Priority, TaskStatus } from "./task-status";

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

export type Person = { id: string; name: string; email: string; image: string | null };

export type TaskCounts = Record<TaskStatus, number>;

export type ProjectSummary = {
  id: string;
  name: string;
  shortDescription: string;
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
  owner: Person;
  /** Paling banyak lima anggota pertama, untuk deretan avatar. */
  members: Person[];
  memberCount: number;
  taskCounts: TaskCounts;
  createdAt: string;
};

export type ProjectDetail = ProjectSummary & {
  description: string;
  canManage: boolean;
  attachments: AttachmentInfo[];
};

export type Member = Person & { isOwner: boolean; joinedAt: string; taskCount: number };

export type AttachmentInfo = {
  id: string;
  name: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: string | null;
  createdAt: string;
  canDelete: boolean;
};

export type Comment = {
  id: string;
  content: string;
  author: Person | null;
  createdAt: string;
  canDelete: boolean;
};

export type Activity = {
  id: string;
  action: string;
  description: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  actor: Person | null;
  project: { id: string; name: string } | null;
  task: { id: string; title: string } | null;
};

export type TaskSummary = {
  id: string;
  project: { id: string; name: string };
  title: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  assignee: Person;
  commentCount: number;
  attachmentCount: number;
  createdAt: string;
};

export type TaskDetail = TaskSummary & {
  description: string;
  createdBy: Person | null;
  attachments: AttachmentInfo[];
  comments: Comment[];
  activities: Activity[];
  members: Member[];
};

export type NotificationInfo = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

export type UserRow = Person & {
  role: Role;
  createdAt: string;
  ownedProjects: number;
  assignedTasks: number;
};

export type UserDetail = UserRow & {
  signInMethods: string[];
  lastActiveAt: string | null;
  projects: { id: string; name: string; isOwner: boolean }[];
};

export type TeamMember = Person & {
  projects: { id: string; name: string }[];
  openTasks: number;
};

export type SearchResults = {
  projects: { id: string; name: string; shortDescription: string }[];
  tasks: { id: string; title: string; status: TaskStatus; projectName: string }[];
};
