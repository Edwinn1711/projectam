import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Path relatif di dalam UPLOAD_DIR. Hanya dibentuk dari nama acak, bukan dari nama asli file. */
export const storagePathFor = (storedName: string) => `${storedName.slice(0, 2)}/${storedName}`;

/**
 * Batas antara aplikasi dan tempat file disimpan. Untuk pindah ke object storage
 * (S3, Supabase Storage), cukup ganti isi objek ini.
 */
function resolvePath(storagePath: string): string {
  if (!/^[0-9a-f]{2}\/[0-9a-f-]{36}\.(pdf|png|jpg|docx)$/.test(storagePath)) {
    throw new Error("Invalid storage path");
  }
  const root = path.resolve(
    /* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? "./storage/uploads",
  );
  return path.join(root, storagePath);
}

export const storage = {
  async save(storagePath: string, bytes: Uint8Array): Promise<void> {
    const target = resolvePath(storagePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes, { flag: "wx" });
  },

  async read(storagePath: string): Promise<Uint8Array<ArrayBuffer> | null> {
    try {
      return new Uint8Array(await readFile(resolvePath(storagePath)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },

  /** Dipanggil setelah baris database hilang. File yatim lebih aman daripada lampiran rusak. */
  async removeAll(storagePaths: string[]): Promise<void> {
    const results = await Promise.allSettled(
      storagePaths.map((item) => rm(resolvePath(item), { force: true })),
    );
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(`Could not delete file ${storagePaths[index]}`, result.reason);
      }
    });
  },
};
