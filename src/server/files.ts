import { randomUUID } from "node:crypto";
import { unzipSync } from "fflate";
import { MAX_FILE_BYTES } from "@/lib/upload-rules";
import { invalid } from "./errors";

const TYPES = {
  pdf: { mimeType: "application/pdf", extensions: ["pdf"] },
  png: { mimeType: "image/png", extensions: ["png"] },
  jpg: { mimeType: "image/jpeg", extensions: ["jpg", "jpeg"] },
  docx: {
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extensions: ["docx"],
  },
} as const;

export type ValidFile = {
  storedName: string;
  originalName: string;
  mimeType: string;
  bytes: Uint8Array;
};

const startsWith = (bytes: Uint8Array, signature: number[]) =>
  signature.every((byte, index) => bytes[index] === byte);

/** DOCX adalah ZIP. Hanya daftar isinya yang dibaca, tidak ada yang diekstrak. */
function isDocx(bytes: Uint8Array): boolean {
  const names = new Set<string>();
  try {
    unzipSync(bytes, {
      filter: (entry) => {
        names.add(entry.name);
        return false;
      },
    });
  } catch {
    return false;
  }
  return names.has("[Content_Types].xml") && names.has("word/document.xml");
}

/** Menentukan tipe dari isi file. Nama file dan Content-Type dari client tidak dipercaya. */
export function detectType(bytes: Uint8Array): keyof typeof TYPES | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) && isDocx(bytes)) return "docx";
  return null;
}

function cleanName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (clean.length <= 200) return clean;
  const dot = clean.lastIndexOf(".");
  return clean.slice(0, 190) + clean.slice(dot);
}

export async function validateFile(file: File): Promise<ValidFile> {
  const originalName = cleanName(file.name);
  const fail = (reason: string) => {
    const message = `${originalName || "File"}: ${reason}`;
    return invalid(message, { attachments: message });
  };

  if (file.size === 0) throw fail("the file is empty.");
  if (file.size > MAX_FILE_BYTES) throw fail("the file is larger than 2 MB.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectType(bytes);
  const extension = originalName.split(".").pop()?.toLowerCase() ?? "";
  if (!type || !(TYPES[type].extensions as readonly string[]).includes(extension)) {
    throw fail("only real PDF, PNG, JPG, and DOCX files are allowed.");
  }

  return {
    storedName: `${randomUUID()}.${type}`,
    originalName,
    mimeType: TYPES[type].mimeType,
    bytes,
  };
}
