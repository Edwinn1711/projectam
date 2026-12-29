import type { NextRequest } from "next/server";
import { registerSchema } from "@/lib/schemas";
import { auth } from "@/server/auth";
import { assertSameOrigin, readJson, toErrorResponse } from "@/server/http";

/**
 * Validasi lengkap (termasuk confirmPassword), lalu diteruskan ke handler Better Auth.
 * Lewat handler, bukan auth.api, supaya pembatas percobaan per IP tetap berlaku.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const { name, email, password } = await readJson(request, registerSchema);
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    const response = await auth.handler(
      new Request(new URL("/api/auth/sign-up/email", request.url), {
        method: "POST",
        headers,
        body: JSON.stringify({ name, email, password }),
      }),
    );
    if (response.ok) {
      const created = Response.json({ data: { name, email } }, { status: 201 });
      for (const cookie of response.headers.getSetCookie()) {
        created.headers.append("set-cookie", cookie);
      }
      return created;
    }
    const { status } = response;
    const { code } = await response.json().catch(() => ({ code: undefined }));
    const taken = String(code).startsWith("USER_ALREADY_EXISTS");
    const message = taken
      ? "An account with this email already exists. Sign in instead."
      : status === 429
        ? "Too many attempts. Wait a moment, then try again."
        : "Could not create the account. Try again.";
    return Response.json(
      {
        error: {
          code: taken ? "EMAIL_TAKEN" : (code ?? "REGISTRATION_FAILED"),
          message,
          fields: taken ? { email: message } : undefined,
        },
      },
      { status: taken ? 409 : status },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
