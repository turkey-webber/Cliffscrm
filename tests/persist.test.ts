import { beforeEach, describe, expect, it } from "vitest";
import { loadState, parseBookJson, STORAGE_KEY } from "../src/persist";
import { todayIso } from "../src/wrapup";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

const company = {
  id: "a",
  name: "Acme Steel",
  city: "",
  address: "",
  phone: "",
  contactName: "",
  contactTitle: "",
  territory: "",
  badges: ["active"],
  research: [
    { source: "Inbox", date: "2026-11-01", fact: "Hiring" },
    { source: "Inbox", date: "2026-11-02", fact: "Hiring" },
  ],
  notes: "Import · CS.csv\nImport · CS.csv",
  nextTouch: "11/20/2026",
  blitzState: "open",
};

describe("loading saved books", () => {
  it("repairs duplicated research/notes and normalizes dates", () => {
    store.set(STORAGE_KEY, JSON.stringify({ companies: [company], countsDay: todayIso(), callsDone: 4 }));
    const s = loadState();
    expect(s.companies[0].research).toHaveLength(1);
    expect(s.companies[0].notes).toBe("Import · CS.csv");
    expect(s.companies[0].nextTouch).toBe("2026-11-20");
    expect(s.callsDone).toBe(4);
  });

  it("starts the daily call and visit counts fresh on a new day", () => {
    store.set(STORAGE_KEY, JSON.stringify({ companies: [], countsDay: "2020-01-01", callsDone: 30, visitsDone: 9 }));
    const s = loadState();
    expect(s.callsDone).toBe(0);
    expect(s.visitsDone).toBe(0);
    expect(s.countsDay).toBe(todayIso());
  });

  it("rejects files that are not book exports", () => {
    expect(() => parseBookJson('{"hello":1}')).toThrow();
  });
});
