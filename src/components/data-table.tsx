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

// Pencarian, urutan, dan halaman dikerjakan server lewat URL, jadi tabel hanya butuh fitur dasar.
const features = tableFeatures({});

export type Column<T extends object> = ColumnDef<typeof features, T>;

/** `columns` harus berada di luar komponen atau di-memo. */
export function DataTable<T extends { id: string }>({
  data,
  columns,
  caption,
}: {
  data: T[];
  columns: Column<T>[];
  caption: string;
}) {
  const table = useTable({ features, columns, data, getRowId: (row) => row.id });
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id} className="hover:bg-transparent">
            {group.headers.map((header) => (
              <TableHead key={header.id} className="px-3 font-medium text-muted-foreground">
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
              <TableCell key={cell.id} className="px-3 py-3">
                <table.FlexRender cell={cell} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
