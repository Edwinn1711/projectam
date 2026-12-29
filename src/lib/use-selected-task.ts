"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** Task yang terbuka di panel detail, disimpan di ?task= supaya bisa dibagikan dan di-bookmark. */
export function useSelectedTask() {
  const params = useSearchParams();
  const select = useCallback((taskId: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (taskId) next.set("task", taskId);
    else next.delete("task");
    // pushState bawaan browser: URL berubah tanpa memuat ulang data halaman.
    window.history.pushState(null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
  }, []);
  return [params.get("task"), select] as const;
}
