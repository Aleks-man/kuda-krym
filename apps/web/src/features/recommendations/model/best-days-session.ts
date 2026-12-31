import { getActiveSeaConditions } from "./sea-condition-mode";
import {
  bestDaysQuerySchema,
  sameSeaConditions,
  bestDaysResponseSchema,
  type BestDaysQuery,
  type BestDaysResponse,
} from "@kuda-krym/contracts";
import { resolveRecommendationDate } from "./crimea-date";
import { recommendationResultLifetime } from "./recommendation-session";

const sessionKey = "kuda-krym:best-days:v1";
const modeKey = "kuda-krym:trip-search-mode:v1";
let memorySession: string | null = null;
let memoryMode: "where" | "when" = "where";
export type BestDaysSession = {
  place: string;
  query: BestDaysQuery;
  conditionsEnabled?: boolean;
  result: BestDaysResponse | null;
  resultSavedAt: number | null;
};

export function parseBestDaysSession(
  raw: string | null,
  now = new Date(),
): BestDaysSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (
      value.version !== 1 ||
      typeof value.place !== "string" ||
      !/^[a-z0-9-]{0,100}$/.test(value.place)
    )
      return null;
    if (value.conditionsEnabled !== undefined && typeof value.conditionsEnabled !== "boolean") return null;
    const query = bestDaysQuerySchema.parse(value.query);
    const parsed = bestDaysResponseSchema.safeParse(value.result);
    const savedAt = value.resultSavedAt;
    const today = resolveRecommendationDate("today", now);
    const result =
      parsed.success &&
      Number.isFinite(savedAt) &&
      savedAt <= now.getTime() &&
      now.getTime() - savedAt < recommendationResultLifetime &&
      parsed.data.location.slug === value.place &&
      parsed.data.query.priority === query.priority &&
      parsed.data.query.time === query.time &&
      sameSeaConditions(parsed.data.query, getActiveSeaConditions(query, value.conditionsEnabled)) &&
      parsed.data.data.every(
        (day) => day.date >= today && Date.parse(day.endsAt) > now.getTime(),
      )
        ? parsed.data
        : null;
    return {
      ...(value.conditionsEnabled !== undefined ? { conditionsEnabled: value.conditionsEnabled } : {}),
      place: value.place,
      query,
      result,
      resultSavedAt: result ? savedAt : null,
    };
  } catch {
    return null;
  }
}
export function readBestDaysSession(): BestDaysSession | null {
  try {
    return parseBestDaysSession(
      window.sessionStorage.getItem(sessionKey) ?? memorySession,
    );
  } catch {
    return parseBestDaysSession(memorySession);
  }
}
export function saveBestDaysSession(session: BestDaysSession): void {
  memorySession = JSON.stringify({ version: 1, ...session });
  try {
    window.sessionStorage.setItem(sessionKey, memorySession);
  } catch {
    /* Storage may be disabled. */
  }
}
export function readTripSearchMode(): "where" | "when" {
  try {
    return (window.sessionStorage.getItem(modeKey) ?? memoryMode) === "when"
      ? "when"
      : "where";
  } catch {
    return memoryMode;
  }
}
export function saveTripSearchMode(mode: "where" | "when"): void {
  memoryMode = mode;
  try {
    window.sessionStorage.setItem(modeKey, mode);
  } catch {
    /* Keep the mode in memory for client navigation. */
  }
}
