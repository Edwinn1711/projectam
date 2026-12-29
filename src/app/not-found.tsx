import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="px-4 py-20">
      <div className="panel mx-auto max-w-lg p-8">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-muted-foreground">
          The address is wrong, the item was deleted, or you do not have access to it.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Go to the dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
