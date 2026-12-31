import { describe, expect, it, vi } from "vitest";
import {
  parseBestDaysSession,
  readBestDaysSession,
  saveBestDaysSession,
  readTripSearchMode,
  saveTripSearchMode,
} from "./best-days-session";
const now = new Date("2026-08-20T05:00Z");
const query = { priority: "calm_sea", time: "morning" } as const;
function session() {
  const source = { status: "FRESH", generatedAt: now.toISOString() };
  return {
    version: 1,
    place: "yalta",
    query,
    resultSavedAt: now.getTime(),
    result: {
      location: {
        id: "47f72fb6-dd75-4ca2-9f78-ad1e594dbcb4",
        slug: "yalta",
        name: "Ялта",
        region: "SOUTH_COAST",
        waterBody: "BLACK_SEA",
        weatherCoordinates: { latitude: 44, longitude: 34 },
        marineCoordinates: { latitude: 44, longitude: 34 },
        coverImage: null,
      },
      generatedAt: now.toISOString(),
      freshness: {
        status: "FRESH",
        sources: { weather: source, marine: source, weatherModels: null },
      },
      query,
      data: [
        {
          date: "2026-08-20",
          startsAt: "2026-08-20T06:00:00.000Z",
          endsAt: "2026-08-20T09:00:00.000Z",
          score: 90,
          confidencePercent: 90,
          limitation: null,
          conditions: {
            airTemperatureCelsius: 26,
            seaSurfaceTemperatureCelsius: 24,
            waveHeightMeters: 0.3,
            windSpeedMetersPerSecond: 3,
          },
        },
      ],
    },
  };
}
describe("best days session", () => {
  it("restores matching results without another request", () => {
    const parsed = parseBestDaysSession(JSON.stringify(session()), now)!;
    expect(parsed.place).toBe("yalta");
    expect(parsed.result!.data[0]!.score).toBe(90);
  });
  it.each([
    "expired",
    "elapsed",
    "wrong-place",
    "wrong-time",
    "invalid-score",
    "future-save",
  ])("keeps the form but discards unsuitable results: %s", (reason) => {
    const value = session();
    if (reason === "expired") value.resultSavedAt -= 31 * 60 * 1000;
    if (reason === "elapsed")
      value.result.data[0]!.endsAt = "2026-08-20T04:00:00.000Z";
    if (reason === "wrong-place") value.result.location.slug = "alushta";
    if (reason === "wrong-time")
      value.result.query = { ...query, time: "day" } as unknown as typeof query;
    if (reason === "invalid-score") value.result.data[0]!.score = 999;
    if (reason === "future-save") value.resultSavedAt += 1000;
    expect(parseBestDaysSession(JSON.stringify(value), now)).toMatchObject({
      place: "yalta",
      query,
      result: null,
      resultSavedAt: null,
    });
  });
  it("ignores malformed storage", () => {
    for (const raw of [
      null,
      "{bad",
      "{}",
      JSON.stringify({ ...session(), version: 2 }),
      JSON.stringify({ ...session(), place: "../yalta" }),
    ])
      expect(parseBestDaysSession(raw, now)).toBeNull();
  });
  it("keeps the mode and draft in memory if browser storage is blocked", () => {
    vi.stubGlobal("window", {
      get sessionStorage() {
        throw new Error("blocked");
      },
    });
    try {
      saveTripSearchMode("when");
      expect(readTripSearchMode()).toBe("when");
      saveBestDaysSession({
        place: "yalta",
        query,
        result: null,
        resultSavedAt: null,
      });
      expect(readBestDaysSession()).toMatchObject({ place: "yalta", query });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it("does not reuse a best-days response for changed personal conditions", () => {
  const value = session();
  const conditions = {minWaveHeightMeters: 0.5, maxWaveHeightMeters: 1};
  const stored = {...value, query: {...value.query, ...conditions}, result: {...value.result, query: {...value.result.query, ...conditions}}};
  expect(parseBestDaysSession(JSON.stringify(stored), now)?.result).not.toBeNull();
  stored.result.query.maxWaveHeightMeters = 1.2;
  const parsed = parseBestDaysSession(JSON.stringify(stored), now);
  expect(parsed?.query).toMatchObject(conditions);
  expect(parsed?.result).toBeNull();
});

it("restores ordinary results with custom inputs paused", () => {
 const value = {...session(),query:{...query,minWaveHeightMeters:2},conditionsEnabled:false};
 const parsed = parseBestDaysSession(JSON.stringify(value),now)!;
 expect(parsed.query.minWaveHeightMeters).toBe(2);
 expect(parsed.conditionsEnabled).toBe(false);
 expect(parsed.result).not.toBeNull();
});

it("restores off-season values and rejects results with a different dry-weather flag", () => {
  const value = session();
  const conditions = { minAirTemperatureCelsius: 0, dryWeather: true } as const;
  const saved = { ...value, query: { ...value.query, ...conditions }, result: { ...value.result, query: { ...value.result.query, ...conditions } } };
  expect(parseBestDaysSession(JSON.stringify(saved), now)?.result).not.toBeNull();
  const changed = { ...saved, query: { ...value.query, minAirTemperatureCelsius: 0 } };
  expect(parseBestDaysSession(JSON.stringify(changed), now)?.result).toBeNull();
  const paused = { ...saved, conditionsEnabled: false, result: value.result };
  expect(parseBestDaysSession(JSON.stringify(paused), now)?.result).not.toBeNull();
});
