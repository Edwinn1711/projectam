import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="grid grid-cols-1 gap-3" aria-busy="true">
      <p className="sr-only" role="status">
        Loading...
      </p>
      <div className="panel p-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((column) => (
          <div key={column} className="panel grid gap-3 p-5">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ))}
      </div>
    </div>
  );
}
