import { describe, expect, it } from "vitest";
import { dialTarget, matchCompany, type Company } from "../src/data";
import { normalizeDate } from "../src/dates";

const c = (id: string, name: string) => ({ id, name }) as Company;

describe("matchCompany", () => {
  const book = [c("1", "Home Depot"), c("2", "Hyundai Mobis Alabama"), c("3", "Acme Steel")];
  it("matches exact and whole-word names", () => {
    expect(matchCompany(book, "acme steel")?.id).toBe("3");
    expect(matchCompany(book, "Hyundai Mobis")?.id).toBe("2");
  });
  it("does not match on a short generic word", () => {
    expect(matchCompany(book, "Home")).toBeUndefined();
    expect(matchCompany(book, "Steel")).toBeUndefined();
  });
});

describe("dialTarget", () => {
  it("adds the US country code", () => {
    expect(dialTarget("(334) 555-0100")).toEqual({ e164: "+13345550100", tel: "+13345550100" });
  });
  it("keeps extensions as a pause", () => {
    expect(dialTarget("334-555-0100 x22")?.tel).toBe("+13345550100,22");
  });
  it("rejects empty or partial numbers", () => {
    expect(dialTarget("")).toBeNull();
    expect(dialTarget("555-0100")).toBeNull();
  });
});

describe("normalizeDate", () => {
  it.each([
    ["2026-11-20", "2026-11-20"],
    ["11/20/2026", "2026-11-20"],
    ["1/5/26", "2026-01-05"],
    ["11/20/2026 9:30 AM", "2026-11-20"],
    ["46346", "2026-11-20"],
    ["Nov 20, 2026", "2026-11-20"],
  ])("%s -> %s", (input, out) => {
    expect(normalizeDate(input)).toBe(out);
  });
  it("returns undefined for non-dates", () => {
    expect(normalizeDate("missing")).toBeUndefined();
    expect(normalizeDate("")).toBeUndefined();
  });
});
