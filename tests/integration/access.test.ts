import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { listActivities } from "@/server/services/activity";
import {
  addProjectAttachment,
  addTaskAttachment,
  deleteAttachment,
  readAttachment,
} from "@/server/services/attachments";
import { addComment, deleteComment, listComments, listConversations } from "@/server/services/comments";
import { getDashboard } from "@/server/services/dashboard";
import { addMember, listMembers, removeMember } from "@/server/services/members";
import { deleteProject, getProject, listProjects, updateProject } from "@/server/services/projects";
import { search } from "@/server/services/search";
import * as tasks from "@/server/services/tasks";
import { listTeam } from "@/server/services/team";
import { changeRole, deleteUser, getUserDetail, listUsers } from "@/server/services/users";
import { makeWorld, pdf, taskInput } from "../helpers";

let world: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  world = await makeWorld();
});

const NOT_FOUND = { status: 404 };
const FORBIDDEN = { status: 403 };

describe("daftar project", () => {
  it("Member melihat project miliknya dan yang diikutinya, Admin melihat semua", async () => {
    const { admin, owner, member, outsider } = world;
    expect(await listProjects(owner)).toHaveLength(1);
    expect(await listProjects(member)).toHaveLength(1);
    expect(await listProjects(outsider)).toHaveLength(0);
    expect(await listProjects(admin)).toHaveLength(1);
  });
});

describe("bukan anggota", () => {
  it("mendapat 404 di semua operasi project, task, dan lampiran", async () => {
    const { owner, outsider, project, task } = world;
    const attachment = await addTaskAttachment(owner, task.id, pdf());
    const comment = await addComment(owner, task.id, "Halo");
    const attempts = [
      () => getProject(outsider, project.id),
      () => updateProject(outsider, project.id, { name: "x" }),
      () => deleteProject(outsider, project.id),
      () => listMembers(outsider, project.id),
      () => addMember(outsider, project.id, outsider.email),
      () => removeMember(outsider, project.id, owner.id),
      () => tasks.listProjectTasks(outsider, project.id),
      () => tasks.createTask(outsider, project.id, taskInput(owner.id)),
      () => tasks.getTask(outsider, task.id),
      () => tasks.updateTask(outsider, task.id, { title: "x" }),
      () => tasks.changeTaskStatus(outsider, task.id, "IN_PROGRESS"),
      () => tasks.deleteTask(outsider, task.id),
      () => addTaskAttachment(outsider, task.id, pdf()),
      () => readAttachment(outsider, attachment.id),
      () => deleteAttachment(outsider, attachment.id),
      () => addProjectAttachment(outsider, project.id, pdf()),
      () => listComments(outsider, task.id),
      () => addComment(outsider, task.id, "x"),
      () => deleteComment(outsider, comment.id),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject(NOT_FOUND);
    expect(await tasks.getTask(owner, task.id)).toMatchObject({ title: "Task", status: "TODO" });
  });

  it("tidak melihat apa pun di daftar, pencarian, dan dashboard", async () => {
    const { owner, outsider, project, task } = world;
    await addComment(owner, task.id, "Halo");
    expect((await tasks.listTasks(outsider)).total).toBe(0);
    // Filter project orang lain tidak boleh memperluas akses.
    expect((await tasks.listTasks(outsider, { projectId: project.id })).total).toBe(0);
    expect(await tasks.listTasksBetween(outsider, "2000-01-01", "2999-01-01", project.id)).toEqual([]);
    expect((await listActivities(outsider, { projectId: project.id })).total).toBe(0);
    expect(await listConversations(outsider)).toEqual([]);
    expect(await listTeam(outsider)).toEqual([]);
    expect(await search(outsider, "Task")).toEqual({ projects: [], tasks: [] });
    expect((await getDashboard(outsider)).stats).toMatchObject({ totalProjects: 0, totalTasks: 0 });
  });
});

describe("anggota biasa", () => {
  it("boleh mengelola task", async () => {
    const { member, project } = world;
    const task = await tasks.createTask(member, project.id, taskInput(member.id));
    await tasks.updateTask(member, task.id, { title: "Baru" });
    await tasks.changeTaskStatus(member, task.id, "IN_PROGRESS");
    await tasks.deleteTask(member, task.id);
  });

  it("tidak boleh mengelola anggota, mengubah, atau menghapus project", async () => {
    const { owner, member, outsider, project } = world;
    for (const attempt of [
      () => addMember(member, project.id, outsider.email),
      () => removeMember(member, project.id, owner.id),
      () => updateProject(member, project.id, { name: "x" }),
      () => updateProject(member, project.id, { ownerId: member.id }),
      () => deleteProject(member, project.id),
      () => addProjectAttachment(member, project.id, pdf()),
    ]) {
      await expect(attempt()).rejects.toMatchObject(FORBIDDEN);
    }
  });

  it("hanya boleh menghapus komentar dan lampiran miliknya", async () => {
    const { owner, member, task } = world;
    const theirs = await addComment(owner, task.id, "Dari owner");
    const theirFile = await addTaskAttachment(owner, task.id, pdf());
    await expect(deleteComment(member, theirs.id)).rejects.toMatchObject(FORBIDDEN);
    await expect(deleteAttachment(member, theirFile.id)).rejects.toMatchObject(FORBIDDEN);

    const own = await addComment(member, task.id, "Dari member");
    const ownFile = await addTaskAttachment(member, task.id, pdf());
    await deleteComment(member, own.id);
    await deleteAttachment(member, ownFile.id);
    // Owner project boleh membersihkan milik siapa pun.
    await deleteComment(owner, (await addComment(member, task.id, "Lagi")).id);
  });

  it("kehilangan akses begitu dikeluarkan", async () => {
    const { owner, member, project } = world;
    await removeMember(owner, project.id, member.id);
    await expect(getProject(member, project.id)).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("Admin", () => {
  it("boleh mengelola project yang tidak diikutinya", async () => {
    const { admin, outsider, project, task } = world;
    await addMember(admin, project.id, outsider.email);
    await tasks.changeTaskStatus(admin, task.id, "IN_PROGRESS");
    await deleteProject(admin, project.id);
    expect(await db.project.count()).toBe(0);
  });
});

describe("kelola user", () => {
  it("ditolak untuk Member", async () => {
    const { owner, member } = world;
    await expect(listUsers(owner)).rejects.toMatchObject(FORBIDDEN);
    await expect(changeRole(owner, owner.id, "ADMIN")).rejects.toMatchObject(FORBIDDEN);
    await expect(deleteUser(owner, member.id)).rejects.toMatchObject(FORBIDDEN);
    await expect(getUserDetail(owner, member.id)).rejects.toMatchObject(FORBIDDEN);
  });

  it("bisa dicari, difilter, dan tidak memuat data rahasia", async () => {
    const { admin, owner, project } = world;
    expect((await listUsers(admin, { q: "OWNER" })).items.map((user) => user.id)).toEqual([owner.id]);
    expect((await listUsers(admin, { role: "ADMIN" })).total).toBe(1);
    const detail = await getUserDetail(admin, owner.id);
    expect(detail.projects).toEqual([{ id: project.id, name: "Project", isOwner: true }]);
    expect(JSON.stringify(detail)).not.toMatch(/password|token/i);
  });

  it("selalu menyisakan satu Admin, juga saat dua permintaan bersamaan", async () => {
    const { admin, member } = world;
    await expect(changeRole(admin, admin.id, "MEMBER")).rejects.toMatchObject({ code: "LAST_ADMIN" });

    await changeRole(admin, member.id, "ADMIN");
    const results = await Promise.allSettled([
      changeRole(admin, member.id, "MEMBER"),
      changeRole(admin, admin.id, "MEMBER"),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  it("menghapus user hanya jika tidak punya project dan task", async () => {
    const { admin, owner, member, outsider, project } = world;
    await expect(deleteUser(admin, owner.id)).rejects.toMatchObject({ code: "USER_OWNS_PROJECTS" });
    await expect(deleteUser(admin, admin.id)).rejects.toMatchObject({ code: "CANNOT_DELETE_SELF" });
    await tasks.createTask(owner, project.id, taskInput(member.id));
    await expect(deleteUser(admin, member.id)).rejects.toMatchObject({ code: "USER_HAS_TASKS" });
    await deleteUser(admin, outsider.id);
    expect(await db.user.findUnique({ where: { id: outsider.id } })).toBeNull();
  });
});
