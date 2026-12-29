import "dotenv/config";
import { randomUUID } from "node:crypto";
import { addDays, fromDateString, today } from "../src/lib/dates";
import { type Priority, STATUS_LABEL, type TaskStatus } from "../src/lib/task-status";
import { db } from "../src/server/db";
import { hashPassword } from "../src/server/password";
import { storage, storagePathFor } from "../src/server/storage";

// Aman dijalankan berulang: akun demo di-upsert, dua project demo dibuat ulang dari awal.
// Data lain tidak disentuh.

const DEMO_PASSWORD = "Password123!";

const ADMIN = "seed-admin";
const BUDI = "seed-member1";
const SARI = "seed-member2";

const USERS = [
  { id: ADMIN, name: "Rani Pratama", email: "admin@projectam.com", role: "ADMIN" },
  { id: BUDI, name: "Budi Santoso", email: "member1@projectam.com", role: "MEMBER" },
  { id: SARI, name: "Sari Wulandari", email: "member2@projectam.com", role: "MEMBER" },
] as const;

const NAME = Object.fromEntries(USERS.map((user) => [user.id, user.name]));

type SeedTask = {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueInDays: number;
  assigneeId: string;
  comments?: [userId: string, content: string][];
};

const PROJECTS: {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  priority: Priority;
  startInDays: number;
  dueInDays: number;
  ownerId: string;
  memberIds: string[];
  tasks: SeedTask[];
}[] = [
  {
    id: "seed-website",
    name: "Website Development",
    shortDescription: "New company website, from page structure to launch",
    description:
      "Rebuild the company website with a clearer service catalogue and a working contact form. Launch after the content is approved.",
    priority: "HIGH",
    startInDays: -14,
    dueInDays: 21,
    ownerId: BUDI,
    memberIds: [BUDI, SARI],
    tasks: [
      { title: "Write the service page copy", description: "Three services, 150 words each. Get approval from marketing before publishing.", status: "TODO", priority: "MEDIUM", dueInDays: 7, assigneeId: SARI },
      { title: "Test the contact form on phones", description: "Check Android and iPhone, including on a slow connection.", status: "TODO", priority: "HIGH", dueInDays: 3, assigneeId: BUDI },
      { title: "Prepare the launch checklist", description: "Domain, redirects, backups, and who to call when something breaks.", status: "TODO", priority: "LOW", dueInDays: 18, assigneeId: SARI },
      { title: "Build the landing page", description: "Follow the approved design. The hero image must stay below 200 KB.", status: "IN_PROGRESS", priority: "HIGH", dueInDays: 2, assigneeId: BUDI, comments: [[SARI, "The hero section looks good. Can we make the heading shorter?"], [BUDI, "Yes, I will cut it to one line today."]] },
      { title: "Set up visitor analytics", description: "Track visits to the service pages and contact form submissions.", status: "IN_PROGRESS", priority: "LOW", dueInDays: -1, assigneeId: SARI, comments: [[BUDI, "This one is past its due date. Do you need help?"]] },
      { title: "Plan the page structure", description: "List of pages, main menu, and what each page contains.", status: "DONE", priority: "MEDIUM", dueInDays: -5, assigneeId: SARI },
      { title: "Choose the color palette", description: "Two proposals, checked for contrast in light and dark mode.", status: "DONE", priority: "LOW", dueInDays: -9, assigneeId: BUDI },
    ],
  },
  {
    id: "seed-mobile",
    name: "Mobile Application Development",
    shortDescription: "Stock app for two warehouses",
    description:
      "Record incoming and outgoing goods from a phone. Stock is calculated from movements, so every change has a history.",
    priority: "MEDIUM",
    startInDays: -20,
    dueInDays: 40,
    ownerId: SARI,
    memberIds: [SARI],
    tasks: [
      { title: "Interview the warehouse staff", description: "Write down how incoming, outgoing, and returned goods are handled now.", status: "DONE", priority: "HIGH", dueInDays: -8, assigneeId: SARI },
      { title: "Design the stock tables", description: "Stock comes from movements, never from a number edited by hand.", status: "IN_PROGRESS", priority: "HIGH", dueInDays: 4, assigneeId: SARI, comments: [[SARI, "Returns need their own movement type."]] },
      { title: "Build the low stock report", description: "Show items below their minimum, with a PDF export.", status: "TODO", priority: "LOW", dueInDays: 14, assigneeId: SARI },
    ],
  },
];

const SAMPLE_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 200]/Contents 4 0 R" +
    "/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj\n" +
    "4 0 obj<</Length 57>>stream\nBT /F1 18 Tf 40 100 Td (Sample task attachment.) Tj ET\nendstream endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
);

const HOUR = 60 * 60 * 1000;
const day = (offset: number) => fromDateString(addDays(today(), offset));
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR);

/** Riwayat yang masuk akal untuk status akhirnya: tiap langkah dilewati satu per satu. */
function activitiesFor(task: SeedTask, projectId: string, ownerId: string, age: number) {
  const steps: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE"];
  return steps.slice(0, steps.indexOf(task.status) + 1).map((status, index) => ({
    projectId,
    userId: index === 0 ? ownerId : task.assigneeId,
    ...(index === 0
      ? { action: "TASK_CREATED" as const, description: `created the task "${task.title}"` }
      : {
          action: "TASK_STATUS_CHANGED" as const,
          description: `moved "${task.title}"`,
          oldValue: STATUS_LABEL[steps[index - 1]],
          newValue: STATUS_LABEL[status],
        }),
    createdAt: hoursAgo(age - index * 5),
  }));
}

async function main() {
  const password = await hashPassword(DEMO_PASSWORD);
  for (const { id, ...user } of USERS) {
    await db.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role },
      create: {
        id,
        ...user,
        accounts: { create: { accountId: id, providerId: "credential", password } },
      },
    });
  }

  const projectIds = PROJECTS.map((project) => project.id);
  const oldFiles = await db.attachment.findMany({
    where: { OR: [{ projectId: { in: projectIds } }, { task: { projectId: { in: projectIds } } }] },
    select: { storagePath: true },
  });
  await db.activityLog.deleteMany({ where: { projectId: { in: projectIds } } });
  await db.notification.deleteMany({ where: { id: { startsWith: "seed-" } } });
  await db.project.deleteMany({ where: { id: { in: projectIds } } });
  await storage.removeAll(oldFiles.map((file) => file.storagePath));

  for (const [projectIndex, project] of PROJECTS.entries()) {
    const { memberIds, tasks, startInDays, dueInDays, ...fields } = project;
    await db.project.create({
      data: {
        ...fields,
        startDate: day(startInDays),
        dueDate: day(dueInDays),
        createdAt: hoursAgo(80 + projectIndex),
        members: { create: memberIds.map((userId) => ({ userId })) },
        activities: {
          create: {
            userId: project.ownerId,
            action: "PROJECT_CREATED",
            description: `created the project "${project.name}"`,
            createdAt: hoursAgo(80 + projectIndex),
          },
        },
      },
    });
    for (const [index, { dueInDays: taskDue, comments = [], ...task }] of tasks.entries()) {
      const age = 70 - index * 6;
      await db.task.create({
        data: {
          ...task,
          projectId: project.id,
          createdById: project.ownerId,
          dueDate: day(taskDue),
          createdAt: hoursAgo(age),
          comments: {
            create: comments.map(([userId, content], order) => ({
              userId,
              content,
              createdAt: hoursAgo(4 - order),
            })),
          },
          activities: {
            create: activitiesFor(tasks[index], project.id, project.ownerId, age),
          },
        },
      });
    }
  }

  const landingPage = await db.task.findFirstOrThrow({
    where: { projectId: "seed-website", title: "Build the landing page" },
  });
  const storedName = `${randomUUID()}.pdf`;
  await storage.save(storagePathFor(storedName), SAMPLE_PDF);
  await db.attachment.create({
    data: {
      taskId: landingPage.id,
      uploadedById: BUDI,
      originalName: "landing-page-design.pdf",
      storedName,
      storagePath: storagePathFor(storedName),
      mimeType: "application/pdf",
      fileSize: SAMPLE_PDF.byteLength,
    },
  });
  await db.notification.create({
    data: {
      id: "seed-notification",
      userId: BUDI,
      title: "New comment on Build the landing page",
      message: `${NAME[SARI]}: The hero section looks good. Can we make the heading shorter?`,
      link: `/tasks/${landingPage.id}`,
      createdAt: hoursAgo(4),
    },
  });

  console.log(`Seeder selesai. Password semua akun demo: ${DEMO_PASSWORD}`);
  for (const user of USERS) console.log(`  ${user.role.padEnd(6)} ${user.email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
