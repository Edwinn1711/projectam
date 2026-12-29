"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="panel mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-bold">This page could not be loaded</h1>
      <p className="mt-2 text-muted-foreground">
        The server or database did not respond. Your data has not changed.
      </p>
      <Button className="mt-6" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
