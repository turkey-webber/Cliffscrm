import { describe, expect, it } from "vitest";
import { ingestParsed, factMatchesCompany } from "../src/import/merge";
import { parseCsvText } from "../src/import/parse";
import { findColumn } from "../src/import/columns";
import type { DropFileMeta, ImportRole, ParsedTable } from "../src/import/types";
import type { Company } from "../src/data";

const meta = (id: string, name: string, role: ImportRole, modifiedTime = 1): DropFileMeta => ({
  id,
  name,
  mimeType: "text/csv",
  modifiedTime,
  role,
  source: "upload",
  kept: true,
});
const table = (headers: string[], rows: string[][]): ParsedTable => ({ headers, rows, text: "" });
const byName = (book: Company[], name: string) => book.find((c) => c.name === name)!;

describe("CSV parsing", () => {
  it("keeps multi-line quoted notes inside one row", () => {
    const t = parseCsvText('Company,Notes\n"Acme Steel","Line one\nline two"\nBaker Foods,ok\n');
    expect(t.rows).toEqual([
      ["Acme Steel", "Line one\nline two"],
      ["Baker Foods", "ok"],
    ]);
  });

  it("reads tab-separated files", () => {
    const t = parseCsvText("Company\tPhone\nAcme\t(334) 555-0100\n");
    expect(t.headers).toEqual(["company", "phone"]);
    expect(t.rows[0]).toEqual(["Acme", "(334) 555-0100"]);
  });
});

describe("column matching", () => {
  it("prefers exact headers over partial ones", () => {
    const h = ["company rep name", "company", "email address", "address"];
    expect(findColumn(h, ["company name", "company"])).toBe(1);
    expect(findColumn(h, ["site address", "address"])).toBe(3);
  });

  it("never reads an email column as an address", () => {
    expect(findColumn(["company", "email address"], ["address"])).toBe(-1);
  });

  it("imports a Contact Summary with rep columns into the right fields", () => {
    const csv = parseCsvText(
      'Company Rep Name,Company,Date Last Contacted,Email Address,Address,Phone,Notes\n' +
        '"Jason Hamond","Acme Steel",11/01/2026,jh@acme.test,"100 Main St Montgomery",(334) 555-0100,"Line one\nline two"\n',
    );
    const r = ingestParsed([{ meta: meta("cs", "Contact Summary.csv", "contact_summary"), table: csv }], [], []);
    expect(r.companies).toHaveLength(1);
    const c = r.companies[0];
    expect(c.name).toBe("Acme Steel");
    expect(c.contactName).toBe("Jason Hamond");
    expect(c.address).toBe("100 Main St");
    expect(c.city).toBe("Montgomery");
    expect(c.lastContacted).toBe("2026-11-01");
  });
});

describe("repeat imports", () => {
  const cs = table(
    ["company name", "phone", "last contacted", "type"],
    [
      ["Acme Steel", "(334) 555-0100", "2026-11-01", "customer"],
      ["Baker Foods", "(334) 555-0101", "2026-10-15", "missing"],
    ],
  );
  const inbox = table(["company name", "notes"], [["Acme Steel", "Posted 6 forklift openings on Indeed 11/20"]]);

  it("does not duplicate research, notes or facts when the same files sync again", () => {
    let book: Company[] = [];
    let facts = [] as ReturnType<typeof ingestParsed>["facts"];
    for (let i = 0; i < 3; i++) {
      const r = ingestParsed(
        [
          { meta: meta("cs", "Contact Summary.csv", "contact_summary"), table: cs },
          { meta: meta("ib", "Expeditor Inbox.csv", "expeditor_inbox"), table: inbox },
        ],
        book,
        facts,
      );
      book = r.companies;
      facts = r.facts;
    }
    const acme = byName(book, "Acme Steel");
    expect(facts).toHaveLength(1);
    expect(acme.research).toHaveLength(1);
    expect(acme.notes.split("\n")).toHaveLength(1);
  });

  it("keeps last-contacted when a newer export lacks that column", () => {
    let book = ingestParsed([{ meta: meta("cs", "CS.csv", "contact_summary"), table: cs }], [], []).companies;
    const cs2 = table(["company name", "type"], [["Acme Steel", "customer"]]);
    book = ingestParsed([{ meta: meta("cs2", "CS2.csv", "contact_summary", 2), table: cs2 }], book, []).companies;
    expect(byName(book, "Acme Steel").lastContacted).toBe("2026-11-01");
  });

  it("replaces status badges when the export states a new status", () => {
    let book = ingestParsed([{ meta: meta("cs", "CS.csv", "contact_summary"), table: cs }], [], []).companies;
    book = ingestParsed(
      [{ meta: meta("cs3", "CS3.csv", "contact_summary", 3), table: table(["company name", "type"], [["Baker Foods", "customer"]]) }],
      book,
      [],
    ).companies;
    expect(byName(book, "Baker Foods").badges).toEqual(["active"]);
  });

  it("keeps badges when the export has no status column", () => {
    let book = ingestParsed([{ meta: meta("cs", "CS.csv", "contact_summary"), table: cs }], [], []).companies;
    book = ingestParsed(
      [{ meta: meta("cs4", "CS4.csv", "contact_summary", 4), table: table(["company name", "phone"], [["Baker Foods", ""]]) }],
      book,
      [],
    ).companies;
    expect(byName(book, "Baker Foods").badges).toContain("missing");
  });
});

describe("fact matching", () => {
  it("does not attach facts to companies that only share a word", () => {
    expect(factMatchesCompany("Montgomery Tire", "Montgomery Steel Works")).toBe(false);
    expect(factMatchesCompany("Acme Steel", "Acme Steel Inc")).toBe(true);
    expect(factMatchesCompany("Acme Steel", "acme steel")).toBe(true);
    expect(factMatchesCompany("Acme", "")).toBe(false);
  });
});
