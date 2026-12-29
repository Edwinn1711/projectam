import "server-only";
import { notFound } from "next/navigation";
import { AppError } from "./errors";

/** Untuk halaman: 403 dan 404 dari service sama-sama menjadi halaman "tidak ditemukan". */
export async function orNotFound<T>(data: Promise<T>): Promise<T> {
  try {
    return await data;
  } catch (error) {
    if (error instanceof AppError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
}
