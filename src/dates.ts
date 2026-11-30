/**
 * Normalize an imported date to YYYY-MM-DD so string comparisons against
 * todayIso() work. Accepts ISO, M/D/YYYY, M/D/YY, "Nov 20, 2026" and Excel
 * serial numbers. Returns undefined when the value is not a recognizable date.
 */
export function normalizeDate(raw: string | undefined | null): string | undefined {
  const v = (raw || "").trim();
  if (!v) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${pad(+iso[2])}-${pad(+iso[3])}`;
  const us = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})\b/);
  if (us) {
    const y = us[3].length === 2 ? 2000 + Number(us[3]) : Number(us[3]);
    const m = Number(us[1]);
    const d = Number(us[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return `${y}-${pad(m)}-${pad(d)}`;
    return undefined;
  }
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    // Excel serial date (days since 1899-12-30)
    const ms = Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86_400_000;
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  if (/[a-z]/i.test(v)) {
    const t = Date.parse(v);
    if (!Number.isNaN(t)) {
      const d = new Date(t);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
  }
  return undefined;
}
