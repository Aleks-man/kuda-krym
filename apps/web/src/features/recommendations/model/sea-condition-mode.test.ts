import { describe, expect, it } from "vitest";
import { getActiveSeaConditions } from "./sea-condition-mode";
describe("custom conditions mode", () => {
  it("omits paused bounds without changing saved values", () => {
    const saved = { minWaveHeightMeters: 2, maxWaveHeightMeters: 5 };
    expect(getActiveSeaConditions(saved, false)).toEqual({});
    expect(getActiveSeaConditions(saved, true)).toEqual(saved);
    expect(saved).toEqual({ minWaveHeightMeters: 2, maxWaveHeightMeters: 5 });
  });
  it("keeps existing stored active conditions working", () => {
    expect(getActiveSeaConditions({ minWaveHeightMeters: 1 })).toEqual({
      minWaveHeightMeters: 1,
    });
    expect(getActiveSeaConditions({})).toEqual({});
  });
});

it("pauses and resumes air and dry-weather conditions without losing zero", () => {
  const conditions = { minAirTemperatureCelsius: 0, dryWeather: true } as const;
  expect(getActiveSeaConditions(conditions, false)).toEqual({});
  expect(getActiveSeaConditions(conditions, true)).toEqual(conditions);
});
