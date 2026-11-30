import { describe, expect, it } from "vitest";
import { buildDueMap, toDialToday } from "../src/flow";
import type { Company } from "../src/data";
import { addDaysIso, todayIso, type WrapUp } from "../src/wrapup";

const company = (over: Partial<Company> = {}): Company => ({
  id: "a",
  name: "Acme Steel",
  city: "Montgomery",
  address: "",
  phone: "(334) 555-0100",
  contactName: "",
  contactTitle: "",
  territory: "",
  badges: ["active"],
  research: [],
  notes: "",
  blitzState: "called",
  ...over,
});
const wrap = (resultDate: string, futureDate: string): WrapUp =>
  ({ id: `w-${resultDate}`, companyId: "a", resultDate, createdAt: resultDate, futureDate }) as unknown as WrapUp;

describe("due dates", () => {
  it("uses the most recent wrap-up, not the earliest follow-up date", () => {
    const old = wrap(addDaysIso(-20), addDaysIso(-10));
    const latest = wrap(todayIso(), addDaysIso(7));
    expect(buildDueMap([latest, old]).get("a")).toBe(addDaysIso(7));
    expect(buildDueMap([old, latest]).get("a")).toBe(addDaysIso(7));
  });

  it("does not put a company you just called back in the queue", () => {
    const old = wrap(addDaysIso(-20), addDaysIso(-10));
    const latest = wrap(todayIso(), addDaysIso(7));
    expect(toDialToday([company({ nextTouch: addDaysIso(7) })], [latest, old])).toHaveLength(0);
  });
});
