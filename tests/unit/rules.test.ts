import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { today } from "@/lib/dates";
import {
  createProjectSchema,
  createTaskSchema,
  readFilter,
  registerSchema,
  taskFilterSchema,
  updateTaskSchema,
} from "@/lib/schemas";
import { canTransition, TASK_STATUSES } from "@/lib/task-status";
import { MAX_FILE_BYTES } from "@/lib/upload-rules";
import { validateFile } from "@/server/files";
import { hashPassword, verifyPassword } from "@/server/password";
import { safeNext } from "@/lib/safe-next";
import { assertWithinLimit } from "@/server/rate-limit";
import { docx, pdf, taskInput } from "../helpers";

describe("workflow status", () => {
  it("hanya mengizinkan dua perpindahan dari sembilan kombinasi", () => {
    const allowed = TASK_STATUSES.flatMap((from) =>
      TASK_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}>${to}`),
    );
    expect(allowed).toEqual(["TODO>IN_PROGRESS", "IN_PROGRESS>DONE"]);
  });
});

describe("tanggal hari ini", () => {
  it("mengikuti Asia/Jakarta, bukan UTC", () => {
    expect(today(new Date("2027-01-01T16:59:59Z"))).toBe("2027-01-01");
    expect(today(new Date("2027-01-01T17:00:00Z"))).toBe("2027-01-02");
  });
});

describe("skema input", () => {
  it("menolak tenggat sebelum hari ini dan menerima hari ini", () => {
    expect(createTaskSchema.safeParse(taskInput("u")).success).toBe(true);
    expect(createTaskSchema.safeParse({ ...taskInput("u"), dueDate: "2020-01-01" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...taskInput("u"), dueDate: "2999-02-30" }).success).toBe(false);
  });

  it("menolak status pada create dan update task", () => {
    expect(createTaskSchema.safeParse({ ...taskInput("u"), status: "DONE" }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ status: "DONE" }).success).toBe(false);
  });

  it("membuang role dari data register", () => {
    const data = {
      name: "A",
      email: "A@Test.Local",
      password: "12345678",
      confirmPassword: "12345678",
      role: "ADMIN",
    };
    const parsed = registerSchema.parse(data);
    expect(parsed).not.toHaveProperty("role");
    expect(parsed.email).toBe("a@test.local");
    expect(registerSchema.safeParse({ ...data, confirmPassword: "lain" }).success).toBe(false);
  });

  it("menolak project yang berakhir sebelum mulai", () => {
    const dates = (startDate: string, dueDate: string) =>
      createProjectSchema.safeParse({ name: "P", startDate, dueDate }).success;
    expect(dates("2027-01-02", "2027-01-01")).toBe(false);
    expect(dates("2027-01-01", "2027-01-01")).toBe(true);
    expect(dates("", "")).toBe(true);
  });

  it("mengabaikan filter URL yang tidak dikenal tanpa membuang filter yang benar", () => {
    const filter = readFilter(taskFilterSchema, { status: "NGAWUR", priority: "HIGH", page: "-1" });
    expect(filter).toEqual({ priority: "HIGH", sort: "due", page: 1 });
  });
});

describe("validasi file", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  it("menerima PDF, PNG, JPG, dan DOCX", async () => {
    await expect(validateFile(pdf())).resolves.toMatchObject({ mimeType: "application/pdf" });
    await expect(validateFile(new File([png], "a.PNG"))).resolves.toMatchObject({ mimeType: "image/png" });
    await expect(
      validateFile(new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "a.jpeg")),
    ).resolves.toMatchObject({ mimeType: "image/jpeg" });
    await expect(validateFile(docx())).resolves.toMatchObject({ originalName: "surat.docx" });
  });

  it("menolak isi yang tidak cocok dengan ekstensi", async () => {
    await expect(validateFile(new File(["<script>"], "a.pdf"))).rejects.toMatchObject({ status: 422 });
    await expect(validateFile(new File([png], "a.pdf"))).rejects.toMatchObject({ status: 422 });
    await expect(validateFile(pdf("a.exe"))).rejects.toMatchObject({ status: 422 });
  });

  it("menolak ZIP biasa yang diberi nama .docx", async () => {
    const zip = new Uint8Array(zipSync({ "virus.exe": new Uint8Array(4) }));
    await expect(validateFile(new File([zip], "a.docx"))).rejects.toMatchObject({ status: 422 });
  });

  it("menerima tepat 2 MB, menolak lebih satu byte dan file kosong", async () => {
    await expect(validateFile(pdf("a.pdf", MAX_FILE_BYTES))).resolves.toBeDefined();
    await expect(validateFile(pdf("a.pdf", MAX_FILE_BYTES + 1))).rejects.toMatchObject({ status: 422 });
    await expect(validateFile(new File([], "a.pdf"))).rejects.toMatchObject({ status: 422 });
  });

  it("membuang path dari nama file dan memakai nama acak di disk", async () => {
    const file = await validateFile(pdf("../../etc/passwd.pdf"));
    expect(file.originalName).toBe("passwd.pdf");
    expect(file.storedName).toMatch(/^[0-9a-f-]{36}\.pdf$/);
  });
});

describe("password", () => {
  it("disimpan sebagai bcrypt dan bisa diverifikasi", async () => {
    const hash = await hashPassword("rahasia123");
    expect(hash).toMatch(/^\$2b\$12\$/);
    await expect(verifyPassword({ hash, password: "rahasia123" })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: "salah" })).resolves.toBe(false);
  });

  it("yang lebih dari 72 byte ditolak, bukan dipotong diam-diam", async () => {
    await expect(hashPassword("a".repeat(72))).resolves.toBeDefined();
    await expect(hashPassword("a".repeat(73))).rejects.toMatchObject({ status: 422 });
    await expect(hashPassword("é".repeat(37))).rejects.toMatchObject({ status: 422 });
  });
});

describe("pembatas permintaan", () => {
  it("menolak setelah batas dan membuka lagi setelah jendelanya lewat", () => {
    const hit = (now: number) => assertWithinLimit("uji", 2, { windowMs: 1000, now });
    hit(0);
    hit(1);
    expect(() => hit(2)).toThrow(expect.objectContaining({ status: 429 }));
    expect(() => hit(1001)).not.toThrow();
  });

  it("menghitung permintaan yang nilainya lebih dari satu", () => {
    const limited = expect.objectContaining({ status: 429 });
    expect(() => assertWithinLimit("sekaligus", 20, { cost: 21 })).toThrow(limited);
    assertWithinLimit("bertahap", 20, { cost: 20 });
    expect(() => assertWithinLimit("bertahap", 20)).toThrow(limited);
  });
});

describe("tujuan setelah login", () => {
  it("tetap di aplikasi ini", () => {
    expect(safeNext("/projects/a?view=members")).toBe("/projects/a?view=members");
    for (const outside of [
      undefined,
      ["/a"],
      "",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/.//evil.example",
      "/x/..//evil.example",
      "/%2e//evil.example",
      "//[",
    ]) {
      expect(safeNext(outside), String(outside)).toBe("/dashboard");
    }
  });
});
