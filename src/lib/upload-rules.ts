export const MAX_FILE_BYTES = 2 * 1024 * 1024;
/** Jumlah lampiran per task dan per project. */
export const MAX_FILES = 5;
export const ACCEPTED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".docx"] as const;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UPLOAD_HINT = "PDF, PNG, JPG, or DOCX, up to 2 MB each";

/** Pemeriksaan cepat di browser. Server memeriksa ulang, termasuk isi file. */
export function checkFile(file: { name: string; size: number }): string | undefined {
  const name = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return `${file.name}: only PDF, PNG, JPG, and DOCX files are allowed.`;
  }
  if (file.size > MAX_FILE_BYTES) return `${file.name}: the file is larger than 2 MB.`;
  return undefined;
}
