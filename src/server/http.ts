import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { MAX_FILE_BYTES, MAX_FILES } from "@/lib/upload-rules";
import { AppError, conflict, forbidden, invalid, notFound } from "./errors";
import { assertWithinLimit } from "./rate-limit";
import { type CurrentUser, requireAuth } from "./session";

type Handler<P> = (input: {
  user: CurrentUser;
  params: P;
  request: NextRequest;
}) => Promise<Response>;

/**
 * Pembungkus semua endpoint: cek asal request, cek sesi, jalankan handler, lalu ubah
 * error apa pun menjadi format JSON yang sama.
 */
export function withUser<P = Record<string, never>>(
  handler: Handler<P>,
  limit?: { name: string; perMinute: number },
) {
  return async (request: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    try {
      assertSameOrigin(request);
      const user = await requireAuth();
      if (limit) assertWithinLimit(`${limit.name}:${user.id}`, limit.perMinute);
      return await handler({ user, params: await context.params, request });
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

/** Lapisan kedua melawan CSRF, di samping cookie SameSite=Lax. */
export function assertSameOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw forbidden("Request origin is not allowed.");
  }
}

// Cukup untuk isian terpanjang (deskripsi 5000 karakter) dalam bentuk JSON.
const MAX_TEXT_BYTES = 64 * 1024;

/** Membaca body teks sambil menghitung ukurannya, jadi berhenti begitu batasnya terlewati. */
export async function readText(request: NextRequest): Promise<string> {
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader?.read(); part?.value; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > MAX_TEXT_BYTES) {
      throw new AppError(413, "PAYLOAD_TOO_LARGE", "The request is too large.");
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function readJson<T extends z.ZodType>(
  request: NextRequest,
  schema: T,
): Promise<z.infer<T>> {
  const text = await readText(request);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new AppError(400, "INVALID_JSON", "The body must be valid JSON.");
  }
  return schema.parse(body);
}

/** Menolak body yang terlalu besar sebelum dibaca ke memori. */
export async function readForm(request: NextRequest, maxBytes: number): Promise<FormData> {
  const length = Number(request.headers.get("content-length"));
  if (!length) throw new AppError(411, "LENGTH_REQUIRED", "The Content-Length header is required.");
  if (length > maxBytes) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "The upload is too large. Each file can be 2 MB at most.");
  }
  try {
    return await request.formData();
  } catch {
    throw new AppError(400, "INVALID_FORM", "The body must be valid multipart/form-data.");
  }
}

const FORM_OVERHEAD = 64 * 1024;

/** Menerima JSON (tanpa file) atau multipart/form-data (file di field "attachments"). */
export async function readJsonOrForm<T extends z.ZodType>(
  request: NextRequest,
  schema: T,
  listFields: string[] = [],
): Promise<{ input: z.infer<T>; files: File[] }> {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return { input: await readJson(request, schema), files: [] };
  }
  const form = await readForm(request, MAX_FILE_BYTES * MAX_FILES + FORM_OVERHEAD);
  const files = form.getAll("attachments").filter((value) => value instanceof File);
  form.delete("attachments");
  const fields: Record<string, unknown> = Object.fromEntries(form);
  for (const field of listFields) fields[field] = form.getAll(field);
  return { input: schema.parse(fields), files };
}

/** Membaca satu file dari field "file". */
export async function readSingleFile(request: NextRequest): Promise<File> {
  const file = (await readForm(request, MAX_FILE_BYTES + FORM_OVERHEAD)).get("file");
  if (!(file instanceof File)) throw invalid("Choose a file first.", { file: "Required" });
  return file;
}

export function toErrorResponse(error: unknown): Response {
  const known = normalize(error);
  if (known) {
    const { status, code, message, fields } = known;
    return Response.json({ error: { code, message, fields } }, { status });
  }
  console.error(error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "Something went wrong on the server. Try again." } },
    { status: 500 },
  );
}

function normalize(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (error instanceof z.ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
    return invalid(error.issues[0]?.message ?? "The data is not valid.", fields);
  }
  // Jaring terakhir untuk balapan antar-request yang lolos dari pengecekan di service.
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return notFound("Record");
    if (error.code === "P2002") return conflict("DUPLICATE", "This record already exists.");
    if (error.code === "P2003") {
      return conflict("STILL_REFERENCED", "Related data has changed. Reload the page.");
    }
  }
  return null;
}
