import { NextResponse } from "next/server";

// Shared by the dashboard's CSV export routes.

export type Cell = string | number | null;

// Quotes a cell when needed, and defuses text a spreadsheet would run as a
// formula (=, +, -, @ …). Numbers (coordinates) are written as-is.
function csvCell(value: Cell): string {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvRow = (cells: Cell[]) => cells.map(csvCell).join(",");

// "Image 1 URL", "Image 2 URL" … headers, and the matching cells, so each
// link gets its own (clickable) column.
export const numberedHeaders = (count: number, label: (n: number) => string) =>
  Array.from({ length: count }, (_, i) => label(i + 1));
export const numberedCells = (count: number, values: (string | null | undefined)[]) =>
  Array.from({ length: count }, (_, i) => values[i] ?? null);

export function csvResponse(filename: string, header: string[], rows: Cell[][]) {
  // BOM so Excel reads the file as UTF-8 (₹, state names with diacritics).
  const csv = "﻿" + [header, ...rows].map(csvRow).join("\r\n") + "\r\n";
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
