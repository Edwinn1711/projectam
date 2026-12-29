import { type APIRequestContext, expect, test } from "@playwright/test";

export const PASSWORD = "Password123!";
export const ORIGIN = "http://localhost:3100";
export const headers = { origin: ORIGIN };

export const ADMIN = "admin@projectam.com";
export const BUDI = "member1@projectam.com";
export const SARI = "member2@projectam.com";

// Percobaan login dibatasi per IP. Tiap login di test ini berperan sebagai pengunjung berbeda.
let visitor = 0;
export const fromNewVisitor = () => ({
  ...headers,
  "x-forwarded-for": `10.0.${test.info().workerIndex}.${++visitor}`,
});

export const pdf = (size = 200) => {
  const buffer = Buffer.alloc(size);
  buffer.write("%PDF-1.4");
  return { name: "proof.pdf", mimeType: "application/pdf", buffer };
};

export async function signIn(request: APIRequestContext, email: string) {
  const response = await request.post("/api/auth/sign-in/email", {
    headers: fromNewVisitor(),
    data: { email, password: PASSWORD },
  });
  expect(response.status(), await response.text()).toBe(200);
}

export async function register(request: APIRequestContext, name: string, extra = {}) {
  const email = `${name.toLowerCase()}-${test.info().workerIndex}-${Date.now()}@e2e.test`;
  const response = await request.post("/api/auth/register", {
    headers: fromNewVisitor(),
    data: { name, email, password: PASSWORD, confirmPassword: PASSWORD, ...extra },
  });
  return { response, email };
}

/** User baru dengan satu project dan satu task, supaya test tidak berebut data seeder. */
export async function makeProject(request: APIRequestContext) {
  const { email } = await register(request, "Owner");
  const project = await request.post("/api/projects", { headers, data: { name: "Drag project" } });
  const projectId = (await project.json()).data.id as string;
  const members = await (await request.get(`/api/projects/${projectId}/members`)).json();
  const task = await request.post(`/api/projects/${projectId}/tasks`, {
    headers,
    data: {
      title: "Movable task",
      description: "Drag me",
      assigneeId: members.data[0].id,
      dueDate: "2099-01-01",
      priority: "LOW",
    },
  });
  expect(task.status(), await task.text()).toBe(201);
  return { email, projectId, taskId: (await task.json()).data.id as string };
}
