import { readdir } from "node:fs/promises";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_FILES } from "@/lib/upload-rules";
import { db } from "@/server/db";
import { addTaskAttachment, readAttachment } from "@/server/services/attachments";
import { addComment } from "@/server/services/comments";
import { getDashboard } from "@/server/services/dashboard";
import { addMember, removeMember } from "@/server/services/members";
import { markRead, listNotifications } from "@/server/services/notifications";
import { createProject, deleteProject, listProjects, updateProject } from "@/server/services/projects";
import * as tasks from "@/server/services/tasks";
import { makeWorld, pdf, projectInput, taskInput } from "../helpers";

let world: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  world = await makeWorld();
});

const storedFiles = async () =>
  (await readdir(process.env.UPLOAD_DIR!, { recursive: true }).catch(() => [])).filter((name) =>
    name.includes("."),
  ).length;

describe("project", () => {
  it("dibuat bersama anggota, lampiran, dan pembuatnya sebagai owner", async () => {
    const { owner, member } = world;
    const { id } = await createProject(
      owner,
      projectInput({ name: "Baru", memberEmails: [member.email, owner.email, member.email] }),
      [pdf()],
    );
    const project = await db.project.findUniqueOrThrow({
      where: { id },
      include: { members: true, attachments: true },
    });
    expect(project.ownerId).toBe(owner.id);
    expect(project.members.map((item) => item.userId).sort()).toEqual([owner.id, member.id].sort());
    expect(project.attachments).toHaveLength(1);
  });

  it("tidak dibuat jika salah satu email tidak terdaftar", async () => {
    const before = await db.project.count();
    await expect(
      createProject(world.owner, projectInput({ memberEmails: ["tidak@ada.local"] })),
    ).rejects.toMatchObject({ status: 422 });
    expect(await db.project.count()).toBe(before);
  });

  it("tanggalnya tetap berurutan saat hanya satu yang diubah, juga di level database", async () => {
    const { owner, project } = world;
    await updateProject(owner, project.id, { startDate: "2027-02-01", dueDate: "2027-03-01" });
    await expect(
      updateProject(owner, project.id, { dueDate: "2027-01-01" }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      db.project.update({ where: { id: project.id }, data: { dueDate: new Date("2027-01-01") } }),
    ).rejects.toThrow();
    await expect(
      updateProject(owner, project.id, { startDate: null, dueDate: "2027-01-01" }),
    ).resolves.toMatchObject({ startDate: null, dueDate: "2027-01-01" });
  });

  it("dibedakan menjadi personal dan official dari jumlah anggotanya", async () => {
    const { owner } = world;
    await createProject(owner, projectInput({ name: "Sendiri" }));
    const names = async (type: "personal" | "official") =>
      (await listProjects(owner, { type })).map((item) => item.name);
    expect(await names("personal")).toEqual(["Sendiri"]);
    expect(await names("official")).toEqual(["Project"]);
  });
});

describe("notifikasi", () => {
  it("sampai ke anggota terkait, bukan ke pelaku atau orang yang sudah dikeluarkan", async () => {
    const { owner, member, outsider, project, task } = world;
    await addComment(member, task.id, "Halo");
    expect(await listNotifications(owner)).toMatchObject({ unread: 1 });
    expect(await listNotifications(member)).toMatchObject({ unread: 0 });

    await removeMember(owner, project.id, member.id);
    await addComment(owner, task.id, "Balasan");
    const forMember = await listNotifications(member);
    expect(forMember.items.filter((item) => item.message.includes("Balasan"))).toEqual([]);

    const [notification] = (await listNotifications(owner)).items;
    await expect(markRead(outsider, notification.id)).rejects.toMatchObject({ status: 404 });
    await markRead(owner, notification.id);
    expect(await listNotifications(owner)).toMatchObject({ unread: 0 });
  });
});

describe("dashboard", () => {
  it("menghitung status dan keterlambatan dari database", async () => {
    const { owner, project, task } = world;
    const second = await tasks.createTask(owner, project.id, taskInput(owner.id));
    await tasks.changeTaskStatus(owner, second.id, "IN_PROGRESS");
    await db.task.update({ where: { id: task.id }, data: { dueDate: new Date("2020-01-10") } });
    const { stats, recentTasks } = await getDashboard(owner);
    expect(stats).toEqual({
      totalProjects: 1,
      totalTasks: 2,
      TODO: 1,
      IN_PROGRESS: 1,
      DONE: 0,
      overdue: 1,
    });
    expect(recentTasks).toHaveLength(2);
  });
});

describe("anggota", () => {
  it("ditambah lewat email akun yang terdaftar, tanpa duplikat", async () => {
    const { owner, member, outsider, project } = world;
    await expect(addMember(owner, project.id, outsider.email)).resolves.toMatchObject({ id: outsider.id });
    await expect(addMember(owner, project.id, member.email)).rejects.toMatchObject({ code: "ALREADY_MEMBER" });
    await expect(addMember(owner, project.id, "tidak@ada.local")).rejects.toMatchObject({ status: 422 });
  });

  it("tidak bisa dikeluarkan selama masih memegang task", async () => {
    const { owner, member, project, task } = world;
    await tasks.updateTask(owner, task.id, { assigneeId: member.id });
    await expect(removeMember(owner, project.id, member.id)).rejects.toMatchObject({ code: "MEMBER_HAS_TASKS" });
    await tasks.updateTask(owner, task.id, { assigneeId: owner.id });
    await removeMember(owner, project.id, member.id);
  });

  it("owner baru bisa dikeluarkan setelah kepemilikan dialihkan", async () => {
    const { owner, member, outsider, project, task } = world;
    await tasks.updateTask(owner, task.id, { assigneeId: member.id });
    await expect(removeMember(owner, project.id, owner.id)).rejects.toMatchObject({ code: "OWNER_CANNOT_LEAVE" });
    await expect(updateProject(owner, project.id, { ownerId: outsider.id })).rejects.toMatchObject({ code: "NOT_A_MEMBER" });
    await updateProject(owner, project.id, { ownerId: member.id });
    await removeMember(member, project.id, owner.id);
  });
});

describe("task", () => {
  it("assignee harus anggota, juga di level database", async () => {
    const { owner, outsider, project, task } = world;
    await expect(tasks.createTask(owner, project.id, taskInput(outsider.id))).rejects.toMatchObject({ status: 422 });
    await expect(tasks.updateTask(owner, task.id, { assigneeId: outsider.id })).rejects.toMatchObject({ status: 422 });
    await expect(
      db.task.update({ where: { id: task.id }, data: { assigneeId: outsider.id } }),
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("yang lewat tenggat tetap bisa diedit, tetapi tidak bisa dimundurkan", async () => {
    const { owner, task } = world;
    await db.task.update({ where: { id: task.id }, data: { dueDate: new Date("2020-01-10") } });
    await expect(
      tasks.updateTask(owner, task.id, { title: "Baru", dueDate: "2020-01-10" }),
    ).resolves.toMatchObject({ title: "Baru" });
    await expect(tasks.updateTask(owner, task.id, { dueDate: "2020-01-11" })).rejects.toMatchObject({ status: 422 });
  });

  it("status hanya maju satu langkah dan tercatat di riwayat", async () => {
    const { owner, task } = world;
    const refused = { code: "INVALID_STATUS_TRANSITION", status: 409 };
    await expect(tasks.changeTaskStatus(owner, task.id, "DONE")).rejects.toMatchObject(refused);
    await tasks.changeTaskStatus(owner, task.id, "IN_PROGRESS");
    await expect(tasks.changeTaskStatus(owner, task.id, "TODO")).rejects.toMatchObject(refused);
    const done = await tasks.changeTaskStatus(owner, task.id, "DONE");
    expect(done.activities.map((activity) => [activity.oldValue, activity.newValue])).toEqual([
      ["In Progress", "Done"],
      ["To Do", "In Progress"],
      [null, null],
    ]);
    await expect(tasks.changeTaskStatus(owner, task.id, "IN_PROGRESS")).rejects.toMatchObject(refused);
  });

  it("dua perpindahan bersamaan hanya berhasil sekali", async () => {
    const { owner, member, task } = world;
    const results = await Promise.allSettled([
      tasks.changeTaskStatus(owner, task.id, "IN_PROGRESS"),
      tasks.changeTaskStatus(member, task.id, "IN_PROGRESS"),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.activityLog.count({ where: { taskId: task.id } })).toBe(2);
  });

  it("bisa dicari dan difilter", async () => {
    const { owner, member, project, task } = world;
    await tasks.createTask(owner, project.id, { ...taskInput(member.id), title: "Laporan 100%" });
    await tasks.changeTaskStatus(owner, task.id, "IN_PROGRESS");
    const titles = async (filter: Parameters<typeof tasks.listTasks>[1]) =>
      (await tasks.listTasks(owner, filter)).items.map((item) => item.title);
    expect(await titles({ q: "LAPORAN" })).toEqual(["Laporan 100%"]);
    expect(await titles({ q: "100%" })).toEqual(["Laporan 100%"]);
    expect(await titles({ status: "IN_PROGRESS" })).toEqual(["Task"]);
    expect(await titles({ assigneeId: member.id })).toEqual(["Laporan 100%"]);
    expect(await titles({ assigneeId: member.id, status: "DONE" })).toEqual([]);
    expect(await titles({ due: "overdue" })).toEqual([]);
    expect(await titles({ due: "today", sort: "newest" })).toEqual(["Laporan 100%", "Task"]);
    await tasks.updateTask(owner, task.id, { priority: "HIGH" });
    expect(await titles({ priority: "HIGH" })).toEqual(["Task"]);
    expect(await titles({ sort: "priority" })).toEqual(["Task", "Laporan 100%"]);
    expect(await titles({ sort: "oldest", page: 2 })).toEqual([]);
  });

  it("perubahan tercatat dengan nilai lama dan baru", async () => {
    const { owner, member, task } = world;
    const updated = await tasks.updateTask(owner, task.id, {
      assigneeId: member.id,
      priority: "HIGH",
    });
    expect(
      updated.activities.filter((item) => item.action === "TASK_UPDATED").map((item) => [item.oldValue, item.newValue]),
    ).toEqual(expect.arrayContaining([["owner", "member"], ["Medium", "High"]]));
  });
});

describe("lampiran", () => {
  it("bisa dibuat bersama task dan dibaca anggota", async () => {
    const { owner, member, project } = world;
    const task = await tasks.createTask(owner, project.id, taskInput(owner.id), [pdf("a.pdf")]);
    const file = await readAttachment(member, task.attachments[0].id);
    expect(file).toMatchObject({ name: "a.pdf", mimeType: "application/pdf" });
    expect(file.bytes.byteLength).toBe(100);
  });

  it("satu file tidak valid membatalkan pembuatan task", async () => {
    const { owner, project } = world;
    const before = [await db.task.count(), await storedFiles()];
    await expect(
      tasks.createTask(owner, project.id, taskInput(owner.id), [pdf(), new File(["x"], "x.pdf")]),
    ).rejects.toMatchObject({ status: 422 });
    expect([await db.task.count(), await storedFiles()]).toEqual(before);
  });

  it("dibatasi jumlahnya, juga saat unggahan bersamaan", async () => {
    const { owner, task } = world;
    const before = await storedFiles();
    const uploads = Array.from({ length: MAX_FILES + 2 }, () =>
      addTaskAttachment(owner, task.id, pdf()),
    );
    const results = await Promise.allSettled(uploads);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(MAX_FILES);
    expect(await storedFiles()).toBe(before + MAX_FILES);
  });

  it("filenya ikut terhapus saat project dihapus", async () => {
    const { owner, project, task } = world;
    const before = await storedFiles();
    await addTaskAttachment(owner, task.id, pdf());
    await deleteProject(owner, project.id);
    expect(await storedFiles()).toBe(before);
    expect(await db.task.count()).toBe(0);
  });
});
