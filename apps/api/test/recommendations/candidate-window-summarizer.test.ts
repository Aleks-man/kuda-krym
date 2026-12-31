import { describe, expect, it } from "vitest";
import { scoreRecommendationCandidate } from "../../src/modules/recommendations/ranking/score-recommendation-candidate.js";

import type { RecommendationContext } from "../../src/modules/recommendations/context/recommendation-context.js";
import type { CandidateForecastBatch } from "../../src/modules/recommendations/forecasts/candidate-forecast.js";
import { summarizeCandidateWindows } from "../../src/modules/recommendations/summaries/candidate-window-summarizer.js";
import type { WeatherForecast } from "../../src/modules/weather/weather-forecast.js";

const context: RecommendationContext = {
  origin: {
    code: "simferopol",
    name: "Симферополь",
    latitude: 44.952117,
    longitude: 34.102417,
  },
  date: "2026-08-24",
  forecastDays: 1,
  visitWindow: {
    startsAt: "2026-08-24T09:00:00.000Z",
    endsAt: "2026-08-24T11:00:00.000Z",
  },
  maxTravelMinutes: 120,
  priority: "CALM_SEA",
};

describe("summarizeCandidateWindows", () => {
  it("selects the inclusive visit window and averages scores and metrics", () => {
    const batch = createBatch([
      createWeatherHour("2026-08-24T08:00", 18, 5, 2),
      createWeatherHour("2026-08-24T09:00", 24, 10, 3),
      createWeatherHour("2026-08-24T10:00", 26, 20, 4),
      createWeatherHour("2026-08-24T11:00", 28, 30, 5),
      createWeatherHour("2026-08-24T12:00", 30, 40, 6),
    ]);

    const result = summarizeCandidateWindows(batch, context);
    const summary = result.available[0]!;

    expect(summary.hourCount).toBe(3);
    expect(summary.averages).toMatchObject({
      airTemperatureCelsius: 26,
      seaSurfaceTemperatureCelsius: 25,
      waveHeightMeters: 0.3,
      windSpeedMetersPerSecond: 4,
      precipitationProbabilityPercent: 20,
    });
    expect(summary.scores.sea).toBeGreaterThan(90);
    expect(summary.scores.weather).toBeGreaterThan(85);
    expect(summary.scores.seaCoveragePercent).toBe(100);
  });

  it("preserves provider failures and marks a missing time window", () => {
    const batch = createBatch([createWeatherHour("2026-08-24T07:00", 20, 5, 2)]);
    batch.failures.push({
      candidateId: "broken",
      slug: "broken",
      code: "FORECAST_UNAVAILABLE",
    });

    const result = summarizeCandidateWindows(batch, context);

    expect(result.available).toEqual([]);
    expect(result.failures).toEqual([
      {
        candidateId: "broken",
        slug: "broken",
        code: "FORECAST_UNAVAILABLE",
      },
      {
        candidateId: "candidate-1",
        slug: "candidate",
        code: "NO_FORECAST_IN_VISIT_WINDOW",
      },
    ]);
  });

  it("reduces sea coverage when marine points are missing", () => {
    const batch = createBatch(
      [createWeatherHour("2026-08-24T10:00", 25, 10, 3)],
      false,
    );

    const summary = summarizeCandidateWindows(batch, context).available[0]!;

    expect(summary.scores.seaCoveragePercent).toBe(40);
    expect(summary.averages.waveHeightMeters).toBeNull();
    expect(summary.averages.seaSurfaceTemperatureCelsius).toBeNull();
  });
});

function createBatch(
  hourly: WeatherForecast["hourly"],
  includeMarine = true,
): CandidateForecastBatch {
  return {
    available: [
      {
        candidate: {
          id: "candidate-1",
          slug: "candidate",
          name: "Кандидат",
          latitude: 44.5,
          longitude: 34,
          surface: "SAND",
          childSuitability: "SUITABLE",
        },
        weather: {
          location: { latitude: 44.5, longitude: 34 },
          timezone: "UTC",
          generatedAt: "2026-08-24T06:00:00.000Z",
          hourly,
        },
        marine: {
          location: { latitude: 44.5, longitude: 34 },
          timezone: "UTC",
          generatedAt: "2026-08-24T06:00:00.000Z",
          hourly: includeMarine
            ? hourly.map((hour) => ({
                time: hour.time,
                seaSurfaceTemperatureCelsius: 25,
                waveHeightMeters: 0.3,
                waveDirectionDegrees: 220,
                wavePeriodSeconds: 4,
              }))
            : [],
        },
      },
    ],
    failures: [],
  };
}

function createWeatherHour(
  time: string,
  temperatureCelsius: number,
  precipitationProbabilityPercent: number,
  windSpeedMetersPerSecond: number,
): WeatherForecast["hourly"][number] {
  return {
    time,
    temperatureCelsius,
    precipitationProbabilityPercent,
    precipitationMillimeters: 0,
    windSpeedMetersPerSecond,
    windDirectionDegrees: 180,
    windGustMetersPerSecond: windSpeedMetersPerSecond + 1,
    cloudCoverPercent: 20,
  };
}

it.each([
  { source: "weather" as const, ageHours: 12, status: "STALE" as const, expected: 55 },
  { source: "marine" as const, ageHours: 12, status: "STALE" as const, expected: 55 },
  { source: "weather" as const, ageHours: 12, status: "FRESH" as const, expected: 55 },
  { source: "marine" as const, ageHours: 0.5, status: "STALE" as const, expected: 80 },
])("accounts for $source aged $ageHours hours with $status status", ({ source, ageHours, status, expected }) => {
  const evaluatedAt = new Date("2026-08-24T06:00:00.000Z");
  const batch = createBatch([createWeatherHour("2026-08-24T10:00", 25, 10, 3)]);
  const fresh = summarizeCandidateWindows(batch, context, evaluatedAt).available[0]!;
  const generatedAt = new Date(evaluatedAt.getTime() - ageHours * 3_600_000).toISOString();
  const forecast = batch.available[0]!;
  const agedBatch = {
    ...batch,
    available: [{
      ...forecast,
      [source]: { ...forecast[source], generatedAt, freshness: { status, generatedAt } },
    }],
  };

  const aged = summarizeCandidateWindows(agedBatch, context, evaluatedAt).available[0]!;
  expect(aged.freshness.sources[source]).toEqual({ status, generatedAt });
  expect(aged.freshness.status).toBe(status);
  expect(aged.freshnessPercent).toBe(expected);
  const freshScore = scoreRecommendationCandidate(fresh, context.priority)!;
  const agedScore = scoreRecommendationCandidate(aged, context.priority)!;
  expect(agedScore.freshness).toEqual(aged.freshness);
  expect(agedScore.rawScore).toBe(freshScore.rawScore);
  expect(agedScore.confidencePercent).toBeLessThan(freshScore.confidencePercent);
  expect(agedScore.score).toBeLessThan(freshScore.score);
});

describe("custom limits over a place visit", () => {
  const hours = () => [createWeatherHour("2026-08-24T09:00", 24, 10, 3), createWeatherHour("2026-08-24T10:00", 26, 20, 7), createWeatherHour("2026-08-24T11:00", 28, 30, 12)];
  it("checks every complete hour, rather than filtering the displayed average", () => {
    const result = summarizeCandidateWindows(createBatch(hours()), {...context, conditions: {maxWindSpeedMetersPerSecond: 6}});
    expect(result.available).toEqual([]);
    expect(result.failures[0]).toMatchObject({code: "CUSTOM_CONDITIONS_NOT_MET", conditions: ["maxWindSpeedMetersPerSecond"]});
  });
  it("accepts inclusive thresholds and excludes the next interval's endpoint", () => {
    const result = summarizeCandidateWindows(createBatch(hours()), {...context, conditions: {minWaterTemperatureCelsius: 25, maxWindSpeedMetersPerSecond: 7}});
    expect(result.available).toHaveLength(1);
    expect(result.available[0]!.hourCount).toBe(2);
    expect(result.available[0]!.averages.windSpeedMetersPerSecond).toBe(5);
  });
  it("does not treat incomplete requested intervals as verified matches", () => {
    const result = summarizeCandidateWindows(createBatch(hours().slice(0, 1)), {...context, conditions: {minWaterTemperatureCelsius: 24}});
    expect(result.available).toEqual([]);
  });
});

it("keeps a short high-wave peak separate from the average for safety warnings", () => {
  const batch = createBatch([createWeatherHour("2026-08-24T09:00",26,10,3),createWeatherHour("2026-08-24T10:00",26,10,3)]);
  const forecast = batch.available[0]!;
  const peaks = {...batch, available:[{...forecast, marine:{...forecast.marine!, hourly:forecast.marine!.hourly.map((hour,index) => ({...hour,waveHeightMeters:index === 0 ? 0 : 2}))}}]};
  const summary = summarizeCandidateWindows(peaks,{...context,conditions:{minWaterTemperatureCelsius:24}}).available[0]!;
  expect(summary.averages.waveHeightMeters).toBe(1);
  expect(summary.averages.maximumWaveHeightMeters).toBe(2);
});

describe("off-season place visits", () => {
  const hours = () => [createWeatherHour("2026-08-24T09:00", 0, 80, 3), createWeatherHour("2026-08-24T10:00", 0, 20, 3), createWeatherHour("2026-08-24T11:00", 0, 20, 3)];
  it("checks precipitation ending at 10 and 11 for a visit from 9 to 11", () => {
    const data = hours();
    data[0] = { ...data[0]!, precipitationMillimeters: 2 };
    const custom = { ...context, conditions: { minAirTemperatureCelsius: 0, dryWeather: true } as const };
    expect(summarizeCandidateWindows(createBatch(data, false), custom).available).toHaveLength(1);
    data[2] = { ...data[2]!, precipitationMillimeters: 0.1 };
    expect(summarizeCandidateWindows(createBatch(data), custom).failures[0]).toMatchObject({ code: "CUSTOM_CONDITIONS_NOT_MET", conditions: expect.arrayContaining(["dryWeather"]) });
  });
  it("rejects a missing precipitation endpoint and a cold hour despite a warm average", () => {
    expect(summarizeCandidateWindows(createBatch(hours().slice(0, 2)), { ...context, conditions: { dryWeather: true } }).available).toEqual([]);
    const data = hours(); data[0] = { ...data[0]!, temperatureCelsius: 8 }; data[1] = { ...data[1]!, temperatureCelsius: -1 };
    expect(summarizeCandidateWindows(createBatch(data), { ...context, conditions: { minAirTemperatureCelsius: 0 } }).available).toEqual([]);
  });
});
