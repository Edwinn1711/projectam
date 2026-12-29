import type { NextRequest } from "next/server";
import { auth } from "@/server/auth";
import { readText, toErrorResponse } from "@/server/http";

export const GET = (request: NextRequest) => auth.handler(request);

/** Better Auth tidak membatasi ukuran body, jadi dibaca dengan batas lebih dulu. */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const body = await readText(request);
    const { url, method, headers } = request;
    return await auth.handler(new Request(url, { method, headers, body: body || undefined }));
  } catch (error) {
    return toErrorResponse(error);
  }
}
