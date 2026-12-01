// Spreadsheet apps run a cell starting with = + - @ as a formula, and guest names come from guests.
function csvCell(value: string | number) {
  const text = typeof value === "string" && /^[=+\-@]/.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function downloadCsv(fileName: string, header: string[], lines: (string | number)[][]) {
  saveFile(fileName, [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n"), "text/csv");
}

export function saveFile(fileName: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
