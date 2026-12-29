/** Hanya menerima path di aplikasi ini, supaya ?next= tidak bisa mengarah ke situs lain. */
export function safeNext(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/dashboard";
  if (!URL.canParse(value, "http://app.local")) return "/dashboard";
  const url = new URL(value, "http://app.local");
  const path = url.pathname + url.search;
  // Diperiksa setelah dinormalkan: "/.//situs.lain" berubah menjadi "//situs.lain",
  // yang dibaca browser sebagai alamat situs lain.
  return url.host === "app.local" && !path.startsWith("//") ? path : "/dashboard";
}
