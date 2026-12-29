"use client";

import { type ColumnDef, tableFeatures, useTable } from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// Pencarian, urutan, dan halaman dikerjakan server lewat URL, jadi tabel hanya butuh fitur dasar.
const features = tableFeatures({});

export type Column<T extends object> = ColumnDef<typeof features, T>;

/** Untuk isi yang menggantikan kolom `wideOnly` saat tabel sempit. */
export const NARROW_ONLY = "@3xl:hidden";
const WIDE_ONLY = "@max-3xl:hidden";

/**
 * `columns` harus berada di luar komponen atau di-memo.
 * Kolom di `wideOnly` hilang saat tabel sempit, jadi isinya perlu tampil di kolom lain dengan `NARROW_ONLY`.
 */
export function DataTable<T extends { id: string }>({
  data,
  columns,
  caption,
  wideOnly = [],
}: {
  data: T[];
  columns: Column<T>[];
  caption: string;
  wideOnly?: string[];
}) {
  const table = useTable({ features, columns, data, getRowId: (row) => row.id });
  const visibility = (columnId: string) => wideOnly.includes(columnId) && WIDE_ONLY;
  return (
    <div className="@container">
      <Table>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent">
              {group.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={cn("px-3 font-medium text-muted-foreground", visibility(header.column.id))}
                >
                  <table.FlexRender header={header} />
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id} className={cn("px-3 py-3", visibility(cell.column.id))}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
