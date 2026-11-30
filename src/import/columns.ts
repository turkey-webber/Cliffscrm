/**
 * Header lookup shared by every importer.
 * Pass 1: exact header match, in the caller's preference order.
 * Pass 2: whole-word match, shortest header wins — so "company" never lands on
 * "company rep name" when a plain "company" column exists, and "address" never
 * reads "email address".
 */
export function findColumn(headers: string[], names: string[]): number {
  const hs = headers.map((h) => h.trim().toLowerCase());
  for (const name of names) {
    const idx = hs.indexOf(name);
    if (idx >= 0) return idx;
  }
  for (const name of names) {
    const re = new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`);
    let best = -1;
    hs.forEach((h, i) => {
      if (!re.test(h)) return;
      if (!/email/.test(name) && /email/.test(h)) return;
      if (best < 0 || h.length < hs[best].length) best = i;
    });
    if (best >= 0) return best;
  }
  return -1;
}

export function col(headers: string[], row: string[], names: string[]): string {
  const idx = findColumn(headers, names);
  return idx >= 0 && row[idx] ? row[idx].trim() : "";
}
