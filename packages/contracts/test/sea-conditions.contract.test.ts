import { describe, expect, it } from "vitest";
import {
  seaConditionsSchema,
  bestDaysQueryParamsSchema,
  recommendationRequestSchema,
} from "../src/index.js";

describe("sea search conditions", () => {
  it("keeps all limits optional and accepts supported endpoints", () => {
    expect(seaConditionsSchema.parse({})).toEqual({});
    expect(
      seaConditionsSchema.parse({
        minWaterTemperatureCelsius: 5,
        minWaveHeightMeters: 0,
        maxWaveHeightMeters: 5,
        maxWindSpeedMetersPerSecond: 12,
      }),
    ).toBeTruthy();
    expect(
      seaConditionsSchema.parse({
        minWaterTemperatureCelsius: 32,
        minWaveHeightMeters: 0.6,
        maxWaveHeightMeters: 0.6,
        maxWindSpeedMetersPerSecond: 1,
      }),
    ).toBeTruthy();
  });
  it.each([
    { minWaterTemperatureCelsius: 40 },
    { minWaterTemperatureCelsius: -10 },
    { minWaterTemperatureCelsius: 24.5 },
    { minWaveHeightMeters: -0.1 },
    { maxWaveHeightMeters: 5.1 },
    { minWaveHeightMeters: 0.15 },
    { maxWindSpeedMetersPerSecond: 0 },
    { maxWindSpeedMetersPerSecond: 13 },
    { maxWindSpeedMetersPerSecond: Number.NaN },
    { minWaveHeightMeters: 0.8, maxWaveHeightMeters: 0.3 },
  ])("rejects unsupported or inverted limits: %j", (value) => {
    expect(seaConditionsSchema.safeParse(value).success).toBe(false);
  });
  it("decodes URL measurements while rejecting empty and malformed parameters", () => {
    expect(
      bestDaysQueryParamsSchema.parse({
        minWaveHeightMeters: "0.6",
        maxWaveHeightMeters: "1",
        maxWindSpeedMetersPerSecond: "6",
      }),
    ).toMatchObject({
      minWaveHeightMeters: 0.6,
      maxWaveHeightMeters: 1,
      maxWindSpeedMetersPerSecond: 6,
    });
    for (const value of ["", "NaN", "1,2", ["0.2", "0.5"]])
      expect(
        bestDaysQueryParamsSchema.safeParse({ minWaveHeightMeters: value })
          .success,
      ).toBe(false);
    expect(
      recommendationRequestSchema.safeParse({
        origin: "yalta",
        date: "2026-08-20",
        time: "day",
        priority: "comfort",
        maxTravelMinutes: 60,
        minWaveHeightMeters: "0.6",
      }).success,
    ).toBe(false);
  });
});
