import { redirect } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { getCurrentUser } from "@/server/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="flex min-h-dvh items-center justify-center p-3 sm:p-6">
      <div className="panel grid w-full max-w-6xl overflow-hidden lg:min-h-[44rem] lg:grid-cols-[1fr_1.15fr]">
        <main className="flex flex-col px-5 py-8 sm:px-12">
          <Logo />
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
            {children}
          </div>
        </main>
        <BoardPreview />
      </div>
    </div>
  );
}

const PREVIEW = [
  { status: "To Do", color: "#1a5cf5", tasks: ["Test the contact form", "Write service copy"] },
  { status: "In Progress", color: "#b9530a", tasks: ["Build the landing page"] },
  { status: "Done", color: "#08794f", tasks: ["Plan the page structure", "Choose the colors"] },
];

function BoardPreview() {
  return (
    <div className="m-3 hidden flex-col justify-between overflow-hidden rounded-xl bg-[#1a5cf5] pt-14 pl-12 text-white lg:flex">
      <div className="pr-12">
        <p className="max-w-md text-4xl leading-tight font-semibold text-balance">
          Every task moves in order, so everyone knows what is next
        </p>
        <p className="mt-4 max-w-sm text-white/85">
          Plan the project, assign the work, and drag each task from To Do to Done.
        </p>
      </div>
      <div
        aria-hidden="true"
        className="mt-10 grid w-[125%] grid-cols-3 gap-3 rounded-tl-2xl bg-[#eef2ff] p-4 pb-16 text-[#1a2140]"
      >
        {PREVIEW.map((column) => (
          <div key={column.status}>
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="size-2 rounded-full" style={{ background: column.color }} />
              {column.status}
            </p>
            {column.tasks.map((task) => (
              <div key={task} className="mt-3 rounded-xl bg-white p-3 text-sm shadow-sm">
                {task}
                <span className="mt-3 block h-1.5 w-12 rounded-full" style={{ background: column.color }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
