import { describe, expect, it } from "vitest";
import { forecastHourSchema, currentWeatherSchema } from "../src/index.js";

const weather = {
  temperatureCelsius: -2, cloudCoverPercent: 100, precipitationProbabilityPercent: 80,
  precipitationMillimeters: 1.5, windSpeedMetersPerSecond: 2, windDirectionDegrees: 90, windGustMetersPerSecond: 3,
};

describe("precipitation contracts", () => {
  it("preserves codes and snowfall units for hourly and current weather", () => {
    const input = { ...weather, weatherCode: 73, snowfallCentimeters: 0.35, rainMillimeters: 1, showersMillimeters: 0 };
    expect(forecastHourSchema.shape.weather.parse(input)).toMatchObject(input);
    expect(currentWeatherSchema.parse({ ...input, time: "2026-12-20T12:00", intervalSeconds: 900, isDay: true })).toMatchObject({ snowfallCentimeters: 0.35, precipitationMillimeters: 1.5 });
  });
  it("accepts old forecasts without precipitation type data", () => {
    expect(forecastHourSchema.shape.weather.parse(weather)).toMatchObject(weather);
  });
  it.each([{ snowfallCentimeters: -1 }, { rainMillimeters: -1 }, { showersMillimeters: -1 }, { weatherCode: 100 }, { weatherCode: 73.5 }])("rejects malformed type fields: %j", fields => {
    expect(forecastHourSchema.shape.weather.safeParse({ ...weather, ...fields }).success).toBe(false);
  });
});
