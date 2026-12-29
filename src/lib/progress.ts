import type { TaskCounts } from "./types";

export const totalTasks = (counts: TaskCounts) => counts.TODO + counts.IN_PROGRESS + counts.DONE;

/** Persentase task yang sudah Done. Project tanpa task dihitung 0. */
export function progressOf(counts: TaskCounts): number {
  const total = totalTasks(counts);
  return total === 0 ? 0 : Math.round((counts.DONE / total) * 100);
}
