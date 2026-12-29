import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MAX_FILES, UPLOAD_HINT } from "@/lib/upload-rules";

export const metadata: Metadata = { title: "Help" };

const TOPICS: [question: string, answer: string][] = [
  [
    "How do I start a project?",
    "On the Home page, choose New project if the form is closed. Fill in Project info, then choose Create Now. You become the owner. Add people by the email address of their Projectam account.",
  ],
  [
    "Why can I not move a task from To Do to Done?",
    "Tasks move one step at a time: To Do, In Progress, Done. They do not move back.",
  ],
  [
    "How do I move a task without a mouse?",
    "Focus a card, press Space to pick it up, use the left and right arrow keys, then press Space to drop it. You can also open the task and use the Move button.",
  ],
  [
    "Who can see my project?",
    "Only its members and Admins. Files can be downloaded by the same people.",
  ],
  [
    "Who can remove members or delete a project?",
    "The project owner and Admins. A member who still has tasks can be removed after those tasks are assigned to someone else.",
  ],
  [
    "Which files can I attach?",
    `${UPLOAD_HINT}. A task or project holds at most ${MAX_FILES} files.`,
  ],
];

export default function HelpPage() {
  return (
    <div className="grid grid-cols-1 gap-3">
      <PageHeader title="Help" description="Short answers about how Projectam works." />
      <dl className="panel divide-y px-5">
        {TOPICS.map(([question, answer]) => (
          <div key={question} className="py-5">
            <dt className="font-semibold">{question}</dt>
            <dd className="mt-1 max-w-prose text-muted-foreground">{answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
