import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type Query = Record<string, string | string[] | undefined>;

export function Pagination({
  page,
  pageSize,
  total,
  noun,
  path,
  query,
}: {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  path: string;
  query: Query;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = Math.min((page - 1) * pageSize + 1, total);
  const last = Math.min(page * pageSize, total);
  const hrefTo = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string" && key !== "task") params.set(key, value);
    }
    params.set("page", String(target));
    return `${path}?${params}`;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
      <p className="text-muted-foreground">
        Showing {first} to {last} of {total} {noun}
      </p>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-2">
          <PageLink href={hrefTo(page - 1)} disabled={page <= 1} label="Previous page">
            <ChevronLeft />
          </PageLink>
          <span>
            Page {page} of {pages}
          </span>
          <PageLink href={hrefTo(page + 1)} disabled={page >= pages} label="Next page">
            <ChevronRight />
          </PageLink>
        </nav>
      )}
    </div>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="icon-sm" aria-label={label}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}
