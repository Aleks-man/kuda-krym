import type {
  CoastalForecast,
  ForecastHour,
  BestDaysQuery,
} from "@kuda-krym/contracts";
import { bestDaysResponseSchema } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import { findBestDays } from "../../src/modules/coastal-forecast/best-days.js";
import { createCandidateWindowSummary } from "../../src/modules/recommendations/summaries/candidate-window-summarizer.js";
import { scoreRecommendationCandidate } from "../../src/modules/recommendations/ranking/score-recommendation-candidate.js";
const now = new Date("2026-08-20T00:00Z");
function hour(
  date = "2026-08-20",
  utcHour = 6,
  sea = 90,
  weather = 90,
): ForecastHour {
  const factor = (
    name: ForecastHour["scores"]["sea"]["factors"][number]["name"],
    score = 90,
  ) => ({ name, score, weight: 0.25 });
  return {
    time: date + "T" + String(utcHour).padStart(2, "0") + ":00",
    weather: {
      temperatureCelsius: 26,
      uvIndex: 3,
      weatherCode: 0,
      precipitationProbabilityPercent: 0,
      precipitationMillimeters: 0,
      windSpeedMetersPerSecond: 3,
      windDirectionDegrees: 0,
      windGustMetersPerSecond: 4,
      cloudCoverPercent: 10,
    },
    marine: {
      seaSurfaceTemperatureCelsius: 24,
      waveHeightMeters: 0.3,
      waveDirectionDegrees: 0,
      wavePeriodSeconds: 4,
    },
    scores: {
      sea: {
        score: sea,
        coveragePercent: 100,
        factors: [
          factor("waveHeight"),
          factor("windSpeed"),
          factor("windGust"),
          factor("waterTemperature"),
        ],
      },
      weather: {
        score: weather,
        coveragePercent: 100,
        factors: [
          factor("airTemperature"),
          factor("precipitationProbability"),
          factor("precipitationAmount"),
          factor("cloudCover"),
        ],
      },
    },
    confidence: { score: 90, level: "HIGH", factors: [] },
  };
}
function forecast(
  hours = [hour(), hour(undefined, 7), hour(undefined, 8)],
): CoastalForecast {
  const source = { status: "FRESH", generatedAt: now.toISOString() } as const;
  return {
    location: {
      id: "47f72fb6-dd75-4ca2-9f78-ad1e594dbcb4",
      slug: "yalta",
      name: "Ялта",
      region: "SOUTH_COAST",
      waterBody: "BLACK_SEA",
      weatherCoordinates: { latitude: 44.5, longitude: 34.2 },
      marineCoordinates: { latitude: 44.4, longitude: 34.2 },
      coverImage: null,
    },
    timezone: "UTC",
    generatedAt: now.toISOString(),
    freshness: {
      status: "FRESH",
      sources: { weather: source, marine: source, weatherModels: null },
    },
    sunTimes: [...new Set(hours.map((h) => h.time.slice(0, 10)))].map(
      (date) => ({ date, sunrise: date + "T03:00", sunset: date + "T17:00" }),
    ),
    hourly: hours,
  };
}
const query: BestDaysQuery = { priority: "calm_sea", time: "all_day" };
const select = (f = forecast(), q = query, at = now) => findBestDays(f, q, at);

describe("best days", () => {
  it("uses exactly the existing place ranking calculation and returns a complete interval", () => {
    const f = forecast();
    const day = select(f).data[0]!;
    const summary = createCandidateWindowSummary(
      {
        id: f.location.id,
        slug: "yalta",
        name: "Ялта",
        latitude: 44.5,
        longitude: 34.2,
        surface: "UNKNOWN",
        childSuitability: "UNKNOWN",
      },
      { startsAt: day.startsAt, endsAt: day.endsAt },
      f.hourly,
      f.freshness,
      now,
    );
    expect(day.score).toBe(
      scoreRecommendationCandidate(summary, "CALM_SEA")!.score,
    );
    expect(day).toMatchObject({
      date: "2026-08-20",
      startsAt: "2026-08-20T06:00:00.000Z",
      endsAt: "2026-08-20T09:00:00.000Z",
    });
    expect(bestDaysResponseSchema.safeParse(select(f)).success).toBe(true);
  });
  it("uses local morning/day/evening windows and never extends past their end", () => {
    const f = forecast(
      Array.from({ length: 15 }, (_, i) => hour(undefined, i + 3)),
    );
    for (const [time, start, end] of [
      ["morning", 5, 10],
      ["day", 9, 14],
      ["evening", 12, 17],
    ] as const) {
      const day = select(f, { ...query, time }).data[0]!;
      expect(Date.parse(day.startsAt)).toBeGreaterThanOrEqual(
        Date.parse("2026-08-20T" + String(start).padStart(2, "0") + ":00Z"),
      );
      expect(Date.parse(day.endsAt)).toBeLessThanOrEqual(
        Date.parse("2026-08-20T" + String(end).padStart(2, "0") + ":00Z"),
      );
    }
  });
  it("ranks the same days differently according to priority", () => {
    const f = forecast([
      hour(undefined, 6, 95, 75),
      hour(undefined, 7, 95, 75),
      hour("2026-08-21", 6, 75, 95),
      hour("2026-08-21", 7, 75, 95),
    ]);
    expect(select(f).data[0]!.date).toBe("2026-08-20");
    expect(select(f, { ...query, priority: "comfort" }).data[0]!.date).toBe(
      "2026-08-21",
    );
  });
  it("prefers warm water with the existing temperature curve", () => {
    const f = forecast([
      hour(),
      hour(undefined, 7),
      hour("2026-08-21"),
      hour("2026-08-21", 7),
    ]);
    f.hourly
      .slice(0, 2)
      .forEach((h) => (h.marine.seaSurfaceTemperatureCelsius = 21));
    f.hourly
      .slice(2)
      .forEach((h) => (h.marine.seaSurfaceTemperatureCelsius = 26));
    expect(select(f, { ...query, priority: "warm_water" }).data[0]!.date).toBe(
      "2026-08-21",
    );
  });
  it("does not bridge missing or bad hours", () => {
    expect(select(forecast([hour(), hour(undefined, 8)])).data).toEqual([]);
    expect(
      select(forecast([hour(), hour(undefined, 7, 30), hour(undefined, 8)]))
        .data,
    ).toEqual([]);
  });
  it.each(["marine", "coverage", "uv", "storm", "confidence", "gusts"])(
    "excludes incomplete or unsafe hours: %s",
    (field) => {
      const f = forecast();
      for (const h of f.hourly) {
        if (field === "marine") h.marine.waveHeightMeters = null;
        if (field === "coverage") h.scores.sea.coveragePercent = 75;
        if (field === "uv") h.weather.uvIndex = null;
        if (field === "storm") h.weather.weatherCode = 95;
        if (field === "confidence") h.confidence.level = "LOW";
        if (field === "gusts")
          h.scores.sea.factors.find((f) => f.name === "windGust")!.score = 20;
      }
      expect(select(f).data).toEqual([]);
    },
  );
  it("excludes high UV and hours outside daylight", () => {
    const f = forecast();
    f.hourly.forEach((h) => (h.weather.uvIndex = 8));
    expect(select(f).data).toEqual([]);
    f.hourly.forEach((h) => (h.weather.uvIndex = 3));
    f.sunTimes[0]!.sunset = "2026-08-20T07:30";
    expect(select(f).data).toEqual([]);
  });
  it("excludes elapsed hours and dates past the seven-day horizon", () => {
    expect(
      select(forecast(), query, new Date("2026-08-20T07:30Z")).data,
    ).toEqual([]);
    expect(
      select(forecast([hour("2026-08-27"), hour("2026-08-27", 7)])).data,
    ).toEqual([]);
  });
  it("does not invent a result without marine or sunrise data", () => {
    const f = forecast();
    f.freshness.sources.marine = null;
    expect(select(f).data).toEqual([]);
    f.freshness.sources.marine = forecast().freshness.sources.marine;
    f.sunTimes = [];
    expect(select(f).data).toEqual([]);
  });
  it("uses deterministic ties, one interval per date and maximum wind/wave", () => {
    const f = forecast();
    f.hourly[1]!.weather.windSpeedMetersPerSecond = 4;
    f.hourly[1]!.marine.waveHeightMeters = 0.5;
    const days = select(f).data;
    expect(days).toHaveLength(1);
    expect(days[0]!.conditions).toMatchObject({
      windSpeedMetersPerSecond: 4,
      waveHeightMeters: 0.5,
    });
  });
  it("reduces stale scores using the same existing confidence penalty", () => {
    const fresh = select().data[0]!.score;
    const f = forecast();
    f.freshness.status = "STALE";
    expect(select(f).data[0]!.score).toBeLessThan(fresh);
  });
});

describe("best days with personal limits", () => {
  it("does not accept an interval whose average hides a cold or windy hour", () => {
    const hours = [hour(), hour(undefined, 7)];
    hours[0]!.marine.seaSurfaceTemperatureCelsius = 28;
    hours[1]!.marine.seaSurfaceTemperatureCelsius = 20;
    expect(select(forecast(hours), {...query, minWaterTemperatureCelsius: 24}).data).toEqual([]);
    expect(select(forecast(hours), {...query, minWaterTemperatureCelsius: 24}).conditionExclusions).toContain("minWaterTemperatureCelsius");
    hours[1]!.weather.windSpeedMetersPerSecond = 8;
    expect(select(forecast(hours), {...query, maxWindSpeedMetersPerSecond: 6}).data).toEqual([]);
  });
  it("can find requested waves without relabelling them as calm or raising the score", () => {
    const hours = [hour(undefined, 6, 55), hour(undefined, 7, 55), hour(undefined, 8, 55)];
    for (const h of hours) { h.marine.waveHeightMeters = 1; h.scores.sea.factors.find(f => f.name === "waveHeight")!.score = 35; }
    expect(select(forecast(hours)).data).toEqual([]);
    const result = select(forecast(hours), {...query, minWaveHeightMeters: 0.8, maxWaveHeightMeters: 1.2});
    expect(result.data).toHaveLength(1);
    expect(result.data[0]!.conditions.waveHeightMeters).toBe(1);
    expect(result.data[0]!.limitation).toBe("Волнение моря");
    expect(result.data[0]!.score).toBeLessThan(90);
  });
  it("does not filter by unspecified comfort factors or a hidden wave ceiling", () => {
    const hours = [hour(), hour(undefined, 7)];
    for (const h of hours) { h.marine.waveHeightMeters = 6; h.weather.weatherCode = 95; h.weather.uvIndex = 8; h.weather.windSpeedMetersPerSecond = 20; h.marine.seaSurfaceTemperatureCelsius = 10; h.confidence.level = "LOW"; h.scores.sea.score = 0; h.scores.weather.score = 0; h.scores.sea.factors.forEach(f => f.score = 0); }
    expect(select(forecast(hours), {...query, minWaveHeightMeters: 2}).data).toHaveLength(1);
    expect(select(forecast(hours), {...query, minWaveHeightMeters: 2, maxWaveHeightMeters: 5}).data).toEqual([]);
    expect(select(forecast(hours)).data).toEqual([]);
  });
  it("allows missing unrequested marine data but never assumes it matches a requested bound", () => {
    const hours = [hour(), hour(undefined, 7)];
    for (const h of hours) { h.marine.waveHeightMeters = null; h.marine.seaSurfaceTemperatureCelsius = null; }
    const input = forecast(hours); input.freshness.sources.marine = null;
    const result = select(input, {...query, maxWindSpeedMetersPerSecond: 4});
    expect(result.data).toHaveLength(1);
    expect(result.data[0]!.conditions.waveHeightMeters).toBeNull();
    expect(select(input, {...query, maxWaveHeightMeters: 1}).data).toEqual([]);
  });
  it("uses inclusive bounds and rejects a single matching hour", () => {
    const hours = [hour(), hour(undefined, 7)];
    const q = {...query, minWaterTemperatureCelsius: 24, minWaveHeightMeters: 0.3, maxWaveHeightMeters: 0.3, maxWindSpeedMetersPerSecond: 3};
    expect(select(forecast(hours), q).data).toHaveLength(1);
    hours[1]!.marine.waveHeightMeters = 0.4;
    expect(select(forecast(hours), q).data).toEqual([]);
  });
});

 it("matches five-metre waves without changing forecast scores or applying old priorities", () => {
   const hours = [hour(undefined, 6, 55), hour(undefined, 7, 55)];
   for (const h of hours) { h.marine.waveHeightMeters = 5; h.scores.sea.factors.find(f => f.name === "waveHeight")!.score = 0; }
   const input = forecast(hours); const before = structuredClone(input);
   const results = (["calm_sea", "warm_water", "comfort"] as const).map(priority =>
     select(input, {...query, priority, minWaveHeightMeters: 4, maxWaveHeightMeters: 5}).data);
   expect(results[0]).toHaveLength(1);
   expect(results[0]![0]!.conditions.waveHeightMeters).toBe(5);
   expect(results[0]![0]!.limitation).toBe("Волнение моря");
   expect(results[0]![0]!.score).toBeLessThan(80);
   expect(results[1]).toEqual(results[0]); expect(results[2]).toEqual(results[0]);
   expect(input).toEqual(before);
   expect(select(input).data).toEqual([]);
 });

describe("off-season best days", () => {
  it("uses precipitation for the upcoming intervals and stops before a rainy hour", () => {
    const hours = [hour(undefined, 6), hour(undefined, 7), hour(undefined, 8), hour(undefined, 9)];
    hours[0]!.weather.precipitationMillimeters = 2;
    hours[3]!.weather.precipitationMillimeters = 1;
    const result = select(forecast(hours), { ...query, minAirTemperatureCelsius: 0, dryWeather: true });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({ startsAt: "2026-08-20T06:00:00.000Z", endsAt: "2026-08-20T08:00:00.000Z" });
    hours[1]!.weather.snowfallCentimeters = 0.1;
    expect(select(forecast(hours), { ...query, dryWeather: true }).data).toEqual([]);
  });
  it("requires two complete dry intervals, not a single endpoint", () => {
    expect(select(forecast([hour(), hour(undefined, 7)]), { ...query, dryWeather: true }).data).toEqual([]);
    expect(select(forecast(), { ...query, dryWeather: true }).data).toHaveLength(1);
  });
  it("allows winter temperatures and missing unrequested marine data", () => {
    const hours = [hour(), hour(undefined, 7), hour(undefined, 8)];
    for (const h of hours) { h.weather.temperatureCelsius = -2; h.marine.waveHeightMeters = null; h.marine.seaSurfaceTemperatureCelsius = null; }
    const input = forecast(hours); input.freshness.sources.marine = null;
    expect(select(input, { ...query, minAirTemperatureCelsius: -2, dryWeather: true }).data).toHaveLength(1);
    expect(select(input, { ...query, minAirTemperatureCelsius: 0 }).data).toEqual([]);
  });
});
