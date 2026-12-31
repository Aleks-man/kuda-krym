import type { ForecastHour } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import type { HourlyWeather } from "../../src/modules/weather/weather-forecast.js";
import { mapWeatherForecastHours } from "../../src/modules/forecast/forecast-hour.mapper.js";
import { getSeaConditionFailures } from "../../src/modules/recommendations/conditions/sea-condition-matcher.js";

function hour(weather: Partial<Omit<HourlyWeather, "time">> = {}): ForecastHour {
  return mapWeatherForecastHours({
    location: { latitude: 44.5, longitude: 34.2 },
    timezone: "UTC",
    generatedAt: "2026-01-20T06:00:00Z",
    hourly: [
      {
        time: "2026-01-20T09:00",
        temperatureCelsius: 0,
        precipitationProbabilityPercent: 20,
        precipitationMillimeters: 0,
        weatherCode: 3,
        rainMillimeters: 0,
        showersMillimeters: 0,
        snowfallCentimeters: 0,
        windSpeedMetersPerSecond: 2,
        windDirectionDegrees: 0,
        windGustMetersPerSecond: 3,
        cloudCoverPercent: 100,
        ...weather,
      },
    ],
  })[0]!;
}

describe("air and dry-weather matching", () => {
  it("accepts inclusive zero and negative air thresholds without requiring marine data or sun", () => {
    expect(
      getSeaConditionFailures(hour(), { minAirTemperatureCelsius: 0 }),
    ).toEqual([]);
    expect(
      getSeaConditionFailures(hour({ temperatureCelsius: -5 }), {
        minAirTemperatureCelsius: -5,
      }),
    ).toEqual([]);
    expect(
      getSeaConditionFailures(hour({ temperatureCelsius: -1 }), {
        minAirTemperatureCelsius: 0,
      }),
    ).toEqual(["minAirTemperatureCelsius"]);
    expect(
      getSeaConditionFailures(hour({ temperatureCelsius: NaN }), {
        minAirTemperatureCelsius: 0,
      }),
    ).toEqual(["minAirTemperatureCelsius"]);
  });
  it("accepts overcast dry intervals with probability at the inclusive threshold", () => {
    expect(
      getSeaConditionFailures(hour(), { dryWeather: true }, hour()),
    ).toEqual([]);
    expect(
      getSeaConditionFailures(
        hour(),
        { dryWeather: true },
        hour({ weatherCode: null, snowfallCentimeters: null }),
      ),
    ).toEqual([]);
  });
  it.each([
    { precipitationMillimeters: 0.01 },
    { precipitationProbabilityPercent: 21 },
    { precipitationProbabilityPercent: NaN },
    { precipitationMillimeters: NaN },
    { weatherCode: 51 },
    { weatherCode: 61 },
    { weatherCode: 73 },
    { weatherCode: 95 },
    { snowfallCentimeters: 0.1 },
    { rainMillimeters: 0.1 },
    { showersMillimeters: 0.1 },
  ])("rejects wet or unconfirmed precipitation intervals %j", (weather) => {
    expect(
      getSeaConditionFailures(hour(), { dryWeather: true }, hour(weather)),
    ).toEqual(["dryWeather"]);
  });
  it("cannot confirm dry weather without the next interval endpoint", () => {
    expect(getSeaConditionFailures(hour(), { dryWeather: true })).toEqual([
      "dryWeather",
    ]);
  });
  it("does not apply unrequested air, precipitation, wind or marine thresholds", () => {
    const wet = hour({
      temperatureCelsius: -15,
      weatherCode: 73,
      precipitationMillimeters: 5,
      windSpeedMetersPerSecond: 20,
    });
    expect(getSeaConditionFailures(wet, {})).toEqual([]);
  });
});
