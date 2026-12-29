import type { ForecastHour, ForecastSunTimes } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import { findBestBeachTime } from "./best-beach-time";
import { getDayPeriodHint } from "./day-period-hint";
const date = "2027-08-20";
const sun: ForecastSunTimes = { date, sunrise: date + "T03:00", sunset: date + "T17:00" };
function forecast(winningPeriod = 0, otherScore = 60): ForecastHour[] {
  return Array.from({ length: 14 }, (_, index) => {
    const utc = index + 3, period = utc < 9 ? 0 : utc < 15 ? 1 : 2;
    const good = period === winningPeriod, score = good ? 90 : otherScore;
    const factor = (name: ForecastHour["scores"]["sea"]["factors"][number]["name"]) => ({ name, score, weight: 0.25 });
    return { time: date + "T" + String(utc).padStart(2, "0") + ":00",
      weather: { temperatureCelsius: 25, uvIndex: 3, weatherCode: 0, precipitationProbabilityPercent: 10, precipitationMillimeters: 0,
        windSpeedMetersPerSecond: good ? 3 : 6, windGustMetersPerSecond: good ? 4 : 9, cloudCoverPercent: 20, windDirectionDegrees: 0 },
      marine: { seaSurfaceTemperatureCelsius: 24, waveHeightMeters: good ? 0.3 : 0.8, waveDirectionDegrees: 0, wavePeriodSeconds: 4 },
      scores: { sea: { score, coveragePercent: 100, factors: [factor("waveHeight"), factor("windSpeed"), factor("waterTemperature"), factor("windGust")] },
        weather: { score, coveragePercent: 100, factors: [factor("airTemperature"), factor("precipitationProbability"), factor("precipitationAmount"), factor("cloudCover")] } },
      confidence: { score: 90, level: "HIGH", factors: [] },
    };
  });
}
const hint = (hours: ForecastHour[], fromTime = date + "T03:00") => getDayPeriodHint(hours, sun, fromTime, findBestBeachTime(hours, date, sun, fromTime));

describe("day period advice", () => {
  it("explains a clear morning advantage using both sea and wind", () => {
    expect(hint(forecast())).toBe("Утром условия лучше: море спокойнее и ветер слабее.");
  });
  it("can recommend the afternoon or evening based on the actual selected day's data", () => {
    expect(hint(forecast(1))).toMatch(/^Днём условия лучше/);
    expect(hint(forecast(2))).toMatch(/^Вечером условия лучше/);
  });
  it("does not claim an advantage when scores are equal or only slightly different", () => {
    expect(hint(forecast(0, 90))).toBeNull();
    expect(hint(forecast(0, 85))).toBeNull();
  });
  it("does not compare periods after silently dropping missing or unreliable readings", () => {
    expect(hint(forecast().filter((_, index) => index !== 7))).toBeNull();
    const hours = forecast(); hours[7]!.confidence.level = "LOW";
    expect(hint(hours)).toBeNull();
    hours[7]!.confidence.level = "HIGH"; hours[7]!.marine.waveHeightMeters = null;
    expect(hint(hours)).toBeNull();
  });
  it("does not disguise an entirely bad day as good", () => {
    const hours = forecast();
    hours.forEach(hour => { hour.scores.sea.score = 40; hour.scores.weather.score = 40; });
    expect(hint(hours)).toBeNull();
  });
  it("does not recommend elapsed morning hours", () => {
    expect(hint(forecast(), date + "T09:00")).toBeNull();
    expect(hint(forecast(1), date + "T09:00")).toMatch(/^Днём/);
  });
  it("requires a concrete indicator instead of inventing a reason from a score", () => {
    const hours = forecast();
    hours.forEach(hour => {
      hour.marine.waveHeightMeters = 0.3; hour.weather.windSpeedMetersPerSecond = 3; hour.weather.windGustMetersPerSecond = 4;
      [...hour.scores.sea.factors, ...hour.scores.weather.factors].forEach(factor => { factor.score = 90; });
    });
    expect(hint(hours)).toBeNull();
  });
  it("explains precipitation when sea and wind do not differ", () => {
    const hours = forecast();
    hours.forEach((hour, index) => { hour.marine.waveHeightMeters = 0.3; hour.weather.windSpeedMetersPerSecond = 3; hour.weather.windGustMetersPerSecond = 4; hour.weather.precipitationProbabilityPercent = index < 6 ? 10 : 50; });
    expect(hint(hours)).toContain("ниже вероятность осадков");
  });
  it("stays consistent with the exact best interval rather than contradicting it", () => {
    const hours = forecast();
    const best = findBestBeachTime(hours, date, sun, date + "T03:00");
    expect(getDayPeriodHint(hours, sun, date + "T03:00", { ...best, start: Date.parse(date + "T08:00Z"), end: Date.parse(date + "T10:00Z") })).toBeNull();
  });
  it("requires sun data and at least two comparable parts of the day", () => {
    const hours = forecast(); const best = findBestBeachTime(hours, date, sun, date + "T03:00");
    expect(getDayPeriodHint(hours, undefined, date + "T03:00", best)).toBeNull();
    expect(hint(hours, date + "T15:00")).toBeNull();
  });
});
