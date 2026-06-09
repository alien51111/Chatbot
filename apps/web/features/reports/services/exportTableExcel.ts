/** UTF-8 CSV with BOM — opens cleanly in Microsoft Excel. */

function escapeCsvCell(v: string | number): string {
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function downloadExcelCompatibleCsv(
  fileBaseName: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const safeName = fileBaseName.replace(/[^\w\-]+/g, "_").slice(0, 120);
  const body = [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\r\n");
  const bom = "\uFEFF";
  const blob = new Blob([bom + body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName || "export"}.csv`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
