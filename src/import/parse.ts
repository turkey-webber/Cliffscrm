import type { ParsedTable } from "./types";

/**
 * RFC 4180-style parser: quoted fields may contain the delimiter, doubled quotes
 * and line breaks (multi-line Notes cells in Q4 exports).
 */
export function parseDelimited(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cur.trim());
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur.trim());
      rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur || row.length) {
    row.push(cur.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell !== ""));
}

function guessDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const tabs = (firstLine.match(/\t/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  return tabs > commas ? "\t" : ",";
}

export function parseCsvText(text: string, delimiter?: string): ParsedTable {
  const clean = text.replace(/^\uFEFF/, "");
  const rows = parseDelimited(clean, delimiter ?? guessDelimiter(clean));
  if (!rows.length) return { headers: [], rows: [], text };
  const headers = rows[0].map((h) => h.toLowerCase());
  return { headers, rows: rows.slice(1), text };
}

async function parsePdf(buffer: ArrayBuffer): Promise<ParsedTable> {
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;
    const parts: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      parts.push(
        content.items
          .map((it) => ("str" in it ? String((it as { str: string }).str) : ""))
          .join(" "),
      );
    }
    const text = parts.join("\n");
    const table = parseCsvText(text);
    if (table.headers.length >= 2) return { ...table, text };
    return { headers: [], rows: [], text };
  } catch {
    return { headers: [], rows: [], text: "" };
  }
}

export async function parseFileBytes(
  name: string,
  mimeType: string,
  buffer: ArrayBuffer,
): Promise<ParsedTable> {
  const lower = name.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (lower.endsWith(".tsv") || mime.includes("tab-separated")) {
    return parseCsvText(new TextDecoder().decode(buffer), "\t");
  }
  if (lower.endsWith(".csv") || mime.includes("csv") || mime === "text/plain") {
    return parseCsvText(new TextDecoder().decode(buffer));
  }
  if (lower.endsWith(".md") || mime.includes("markdown")) {
    const text = new TextDecoder().decode(buffer);
    return { headers: [], rows: [], text };
  }
  if (
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    mime.includes("spreadsheet") ||
    mime.includes("excel")
  ) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array" });
    // Use the sheet with the most rows as the table (planners often put a cover tab first);
    // keep every sheet's text so recall facts can still see the other tabs.
    const tables = wb.SheetNames.map((name) => parseCsvText(XLSX.utils.sheet_to_csv(wb.Sheets[name]), ","));
    const best = tables.reduce<ParsedTable | null>(
      (a, t) => (!a || t.rows.length > a.rows.length ? t : a),
      null,
    ) || { headers: [], rows: [], text: "" };
    return { ...best, text: tables.map((t) => t.text).join("\n") };
  }
  if (lower.endsWith(".docx") || mime.includes("wordprocessingml") || mime.includes("msword")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const text = result.value || "";
    // Word planners often use line/tab tables — try CSV heuristic
    const asCsv = parseCsvText(
      text
        .split(/\n+/)
        .map((l) => l.replace(/\t+/g, ",").trim())
        .filter(Boolean)
        .join("\n"),
    );
    if (asCsv.headers.length >= 2 && asCsv.rows.length) return { ...asCsv, text };
    return { headers: [], rows: [], text };
  }
  if (lower.endsWith(".pdf") || mime.includes("pdf")) {
    return parsePdf(buffer);
  }
  // Fallback: treat as text
  try {
    const text = new TextDecoder().decode(buffer);
    return parseCsvText(text);
  } catch {
    return { headers: [], rows: [], text: "" };
  }
}

export async function parseBrowserFile(file: File): Promise<ParsedTable> {
  const buffer = await file.arrayBuffer();
  return parseFileBytes(file.name, file.type, buffer);
}
