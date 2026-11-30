import { isDemoCompany, type Company, type Dialer } from "./data";
import { pruneExpiredMpc, type MpcCandidate } from "./mpc";
import { DEFAULT_NEWSLETTER_PREFS, type NewsletterPrefs } from "./newsletter";
import { DEFAULT_SCOUT_PREFS, type ScoutJob, type ScoutPrefs } from "./scout";
import { DEFAULT_DOCK, normalizeDock, type DockId } from "./shell";
import { addDaysIso, todayIso, type CaptureItem, type WrapUp } from "./wrapup";
import { normalizeDate } from "./dates";
import { mergeNotes, mergeResearch } from "./import/merge";

export const STORAGE_KEY = "cliffscrm-prototype-v4";
/** Keep recent wrap-ups only — unbounded growth blows past localStorage on Pages. */
export const WRAP_UP_KEEP_DAYS = 45;

export function pruneAgedWrapUps(wrapUps: WrapUp[], keepDays = WRAP_UP_KEEP_DAYS): WrapUp[] {
  const cutoff = addDaysIso(-keepDays);
  return wrapUps.filter((w) => {
    const day = (w.resultDate || w.createdAt || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return true;
    return day >= cutoff;
  });
}

export type Persisted = {
  companies: Company[];
  myScore: number;
  callsDone: number;
  visitsDone: number;
  importLog: string;
  dialer: Dialer;
  /** After Save & next, automatically dial the next phone (default on). */
  autoDialNext: boolean;
  wrapUps: WrapUp[];
  captures: CaptureItem[];
  mpc: MpcCandidate[];
  todayMode: "desk" | "car";
  newsletterPrefs: NewsletterPrefs;
  /** Seen Gmail/Drive/local drop resume keys to avoid re-ingest */
  mpcSeenIds: string[];
  mpcDropFolderName: string;
  scoutJobs: ScoutJob[];
  scoutPrefs: ScoutPrefs;
  /** Rearrangeable bottom dock shortcuts */
  dockOrder: DockId[];
  /** Day (YYYY-MM-DD, Central) that callsDone / visitsDone belong to. */
  countsDay: string;
};

export function defaultPersisted(): Persisted {
  return {
    companies: [],
    myScore: 0,
    callsDone: 0,
    visitsDone: 0,
    importLog: "Waiting for Contact summary / Sales Planner drop…",
    dialer: "iphone",
    autoDialNext: true,
    wrapUps: [],
    captures: [],
    mpc: [],
    todayMode: "desk",
    newsletterPrefs: { ...DEFAULT_NEWSLETTER_PREFS },
    mpcSeenIds: [],
    mpcDropFolderName: "",
    scoutJobs: [],
    scoutPrefs: { ...DEFAULT_SCOUT_PREFS },
    dockOrder: [...DEFAULT_DOCK],
    countsDay: todayIso(),
  };
}

/**
 * Repair books saved by older versions: normalize imported dates to YYYY-MM-DD
 * and collapse research / note lines duplicated by repeated syncs.
 */
export function cleanCompany(c: Company): Company {
  const research = mergeResearch([], Array.isArray(c.research) ? c.research : []);
  const notes = mergeNotes("", typeof c.notes === "string" ? c.notes : "");
  const nextTouch = c.nextTouch ? normalizeDate(c.nextTouch) : undefined;
  const lastContacted = c.lastContacted ? normalizeDate(c.lastContacted) || c.lastContacted : undefined;
  return { ...c, research, notes, nextTouch, lastContacted };
}

function normalizePersisted(parsed: Partial<Persisted>): Persisted {
  const companies = Array.isArray(parsed.companies)
    ? parsed.companies.filter((c) => c && !isDemoCompany(c as Company)).map(cleanCompany)
    : [];
  const today = todayIso();
  // Daily goals: counts saved on an earlier day start fresh today.
  const sameDay = parsed.countsDay === today;
  return {
    ...defaultPersisted(),
    companies,
    myScore: typeof parsed.myScore === "number" ? parsed.myScore : 0,
    callsDone: sameDay && typeof parsed.callsDone === "number" ? parsed.callsDone : 0,
    visitsDone: sameDay && typeof parsed.visitsDone === "number" ? parsed.visitsDone : 0,
    countsDay: today,
    dialer:
      parsed.dialer === "aircall" || parsed.dialer === "google_voice" || parsed.dialer === "iphone"
        ? parsed.dialer
        : "iphone",
    wrapUps: pruneAgedWrapUps(Array.isArray(parsed.wrapUps) ? parsed.wrapUps : []),
    captures: Array.isArray(parsed.captures) ? parsed.captures : [],
    mpc: pruneExpiredMpc(Array.isArray(parsed.mpc) ? (parsed.mpc as MpcCandidate[]) : []),
    todayMode:
      parsed.todayMode === "car" || (parsed.todayMode as string) === "truck" ? "car" : "desk",
    autoDialNext: parsed.autoDialNext !== false,
    newsletterPrefs: {
      ...DEFAULT_NEWSLETTER_PREFS,
      ...(parsed.newsletterPrefs || {}),
      suggestions: Array.isArray(parsed.newsletterPrefs?.suggestions)
        ? parsed.newsletterPrefs!.suggestions
        : [],
    },
    mpcSeenIds: Array.isArray(parsed.mpcSeenIds) ? parsed.mpcSeenIds.map(String).slice(0, 500) : [],
    mpcDropFolderName: typeof parsed.mpcDropFolderName === "string" ? parsed.mpcDropFolderName : "",
    scoutJobs: Array.isArray(parsed.scoutJobs) ? (parsed.scoutJobs as ScoutJob[]).slice(0, 500) : [],
    scoutPrefs: { ...DEFAULT_SCOUT_PREFS, ...(parsed.scoutPrefs || {}) },
    dockOrder: normalizeDock((parsed as { dockOrder?: unknown }).dockOrder),
    importLog:
      companies.length === 0 && (!parsed.importLog || /demo/i.test(parsed.importLog || ""))
        ? defaultPersisted().importLog
        : (parsed.importLog ?? defaultPersisted().importLog),
  };
}

export function loadState(): Persisted {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem("cliffscrm-prototype-v3") ||
      localStorage.getItem("cliffscrm-prototype-v2");
    if (!raw) return defaultPersisted();
    return normalizePersisted(JSON.parse(raw) as Partial<Persisted>);
  } catch {
    return defaultPersisted();
  }
}

export type SaveStateResult = { ok: true } | { ok: false; error: string };

export function saveState(payload: Persisted): SaveStateResult {
  const next: Persisted = {
    ...payload,
    wrapUps: pruneAgedWrapUps(payload.wrapUps),
    mpc: pruneExpiredMpc(payload.mpc),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return { ok: true };
  } catch (e) {
    const name = e instanceof DOMException ? e.name : "";
    const msg = e instanceof Error ? e.message : "Save failed";
    if (name === "QuotaExceededError" || /quota/i.test(msg)) {
      return { ok: false, error: "Storage full — Export book JSON from More → Import, then free space" };
    }
    return { ok: false, error: msg || "Could not save desk" };
  }
}

export function exportBookJson(payload: Persisted): string {
  return JSON.stringify(
    {
      ...payload,
      wrapUps: pruneAgedWrapUps(payload.wrapUps),
      mpc: pruneExpiredMpc(payload.mpc),
      exportedAt: new Date().toISOString(),
      source: "CliffsCRM",
    },
    null,
    2,
  );
}

export function parseBookJson(raw: string): Persisted {
  const parsed = JSON.parse(raw) as Partial<Persisted>;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.companies)) {
    throw new Error("Not a CliffsCRM book file");
  }
  return normalizePersisted(parsed);
}
