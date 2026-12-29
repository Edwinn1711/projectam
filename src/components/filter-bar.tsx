"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export type FilterSelect = {
  name: string;
  label: string;
  /** Teks saat filter tidak dipakai. Kosongkan untuk pilihan yang selalu punya nilai, seperti urutan. */
  all?: string;
  fallback?: string;
  options: { value: string; label: string }[];
};

/** Pencarian dan filter yang tersimpan di URL, jadi bisa dibagikan dan di-bookmark. */
export function FilterBar({
  searchLabel,
  selects = [],
}: {
  searchLabel: string;
  selects?: FilterSelect[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const q = params.get("q") ?? "";

  useEffect(() => () => clearTimeout(timer.current), []);
  // Input tidak dikontrol, jadi perlu disamakan saat URL berubah dari luar.
  useEffect(() => {
    if (input.current && input.current.value.trim() !== q) input.current.value = q;
  }, [q]);

  function update(changes: Record<string, string>) {
    // Baca URL terbaru, karena panel detail mengubahnya tanpa render ulang halaman.
    const next = new URLSearchParams(window.location.search);
    next.delete("page");
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    startTransition(() =>
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }),
    );
  }

  const removable = ["q", ...selects.filter((select) => select.all).map((select) => select.name)];
  const active = removable.some((name) => params.get(name));

  function clear() {
    clearTimeout(timer.current);
    if (input.current) input.current.value = "";
    update(Object.fromEntries(removable.map((name) => [name, ""])));
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <div className="relative w-full sm:w-60">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={input}
          type="search"
          defaultValue={q}
          maxLength={100}
          placeholder={searchLabel}
          aria-label={searchLabel}
          className="pl-9"
          onChange={(event) => {
            const value = event.target.value.trim();
            clearTimeout(timer.current);
            timer.current = setTimeout(() => update({ q: value }), 300);
          }}
        />
      </div>
      {selects.map((select) => (
        <NativeSelect
          key={select.name}
          aria-label={select.label}
          value={params.get(select.name) ?? select.fallback ?? ""}
          className="max-sm:min-w-[calc(50%-0.25rem)] max-sm:flex-1 sm:max-w-44"
          onChange={(event) => update({ [select.name]: event.target.value })}
        >
          {select.all && <NativeSelectOption value="">{select.all}</NativeSelectOption>}
          {select.options.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ))}
      {active && (
        <Button variant="ghost" onClick={clear}>
          <X /> Clear filters
        </Button>
      )}
    </div>
  );
}
