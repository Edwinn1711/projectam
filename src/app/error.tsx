"use client";

import { PageError } from "@/components/page-error";

// Menangkap error dari layout, misalnya saat sesi tidak bisa dibaca karena database mati.
export default function RootError(props: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <PageError {...props} />
    </main>
  );
}
