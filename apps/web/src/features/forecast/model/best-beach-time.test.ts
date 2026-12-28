import type { ForecastHour, ForecastSunTimes } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import { findBestBeachTime, isBestBeachHour } from "./best-beach-time";

const date = "2026-08-20";
const sun: ForecastSunTimes = { date, sunrise: date + "T03:00", sunset: date + "T16:00" };
function hour(utcHour: number, score = 90): ForecastHour {
  const factor = (name: ForecastHour["scores"]["sea"]["factors"][number]["name"]) => ({ name, score, weight: 0.25 });
  return { time: date + "T" + String(utcHour).padStart(2, "0") + ":00",
    weather: { temperatureCelsius: 25, uvIndex: 3, weatherCode: 0, precipitationProbabilityPercent: 10,
      precipitationMillimeters: 0, windSpeedMetersPerSecond: 3, windGustMetersPerSecond: 4, cloudCoverPercent: 20, windDirectionDegrees: 0 },
    marine: { seaSurfaceTemperatureCelsius: 24, waveHeightMeters: 0.3, waveDirectionDegrees: 0, wavePeriodSeconds: 4 },
    scores: {
      sea: { score, coveragePercent: 100, factors: [factor("waveHeight"), factor("windSpeed"), factor("waterTemperature"), factor("windGust")] },
      weather: { score, coveragePercent: 100, factors: [factor("airTemperature"), factor("precipitationProbability"), factor("precipitationAmount"), factor("cloudCover")] },
    }, confidence: { score: 90, level: "HIGH", factors: [] },
  };
}
const select = (hours: ForecastHour[], fromTime = date + "T00:00", daylight: ForecastSunTimes | undefined = sun) => findBestBeachTime(hours, date, daylight, fromTime);

describe("best beach time", () => {
  it("selects three consecutive daylight hours and reports Crimea time and real conditions", () => {
    const result = select([hour(6), hour(7), hour(8)]);
    expect(result).toMatchObject({ label: "09:00–12:00", start: Date.parse(date + "T06:00Z"), end: Date.parse(date + "T09:00Z") });
    expect(result.explanation).toBe("Ветер до 3.0 м/с · волна до 0.3 м · без осадков");
    expect(isBestBeachHour(date + "T06:00", result)).toBe(true);
    expect(isBestBeachHour(date + "T09:00", result)).toBe(false);
  });
  it("ranks equal-length windows by their weakest hourly score before their average", () => {
    expect(select([hour(6, 70), hour(7, 100), hour(8, 100), hour(9, 80)]).label).toBe("10:00–13:00");
  });
  it("uses the earlier window when scores tie and accepts a two-hour window", () => {
    expect(select([hour(6), hour(7), hour(8), hour(9)]).label).toBe("09:00–12:00");
    expect(select([hour(6), hour(7)]).label).toBe("09:00–11:00");
  });
  it("does not bridge a missing or unsuitable hour, even if the timeline omits that hour", () => {
    expect(select([hour(6), hour(8)]).start).toBeNull();
    expect(select([hour(6), hour(7, 30), hour(8)]).start).toBeNull();
  });
  it("does not recommend night, elapsed hours or intervals extending beyond sunset", () => {
    expect(select([hour(0), hour(1)]) .start).toBeNull();
    expect(select([hour(6), hour(7)], date + "T07:00").start).toBeNull();
    expect(select([hour(15), hour(16)]).start).toBeNull();
    expect(select([hour(6), hour(7)], date + "T00:00", { ...sun, sunset: date + "T07:30" }).start).toBeNull();
  });
  it("does not let good weighted totals hide cold water or strong gusts", () => {
    for (const name of ["waterTemperature", "windGust"] as const) {
      const hours = [hour(6), hour(7)];
      hours.forEach(hour => { hour.scores.sea.factors.find(factor => factor.name === name)!.score = 30; });
      expect(select(hours).start).toBeNull();
      expect(select(hours).explanation).toContain(name === "waterTemperature" ? "температура воды" : "порывы ветра");
    }
  });
  it("excludes thunderstorms, high UV and low-confidence forecasts", () => {
    for (const reason of ["гроза", "высокий УФ-индекс", "низкая надёжность прогноза"]) {
      const hours = [hour(6), hour(7)];
      hours.forEach(hour => {
        if (reason === "гроза") hour.weather.weatherCode = 95;
        else if (reason === "высокий УФ-индекс") hour.weather.uvIndex = 6;
        else hour.confidence.level = "LOW";
      });
      expect(select(hours).start).toBeNull();
      expect(select(hours).explanation).toContain(reason);
    }
  });
  it("requires complete sea scores and UV readings instead of inventing missing values", () => {
    for (const field of ["sea", "uv"] as const) {
      const hours = [hour(6), hour(7)];
      hours.forEach(hour => {
        if (field === "sea") { hour.scores.sea.score = null; hour.marine.waveHeightMeters = null; }
        else hour.weather.uvIndex = undefined;
      });
      expect(select(hours).start).toBeNull();
      expect(select(hours).explanation).toContain("Недостаточно данных");
    }
  });
  it("allows overcast weather when both existing aggregate scores remain good", () => {
    const hours = [hour(6), hour(7)];
    hours.forEach(hour => { hour.scores.weather.factors.find(factor => factor.name === "cloudCover")!.score = 40; });
    expect(select(hours).start).not.toBeNull();
  });
  it("handles absent sun data, empty forecasts and unsorted input", () => {
    expect(findBestBeachTime([hour(6)], date, undefined, date + "T00:00").start).toBeNull();
    expect(select([]).start).toBeNull();
    expect(select([hour(8), hour(6), hour(7)]).label).toBe("09:00–12:00");
    expect(isBestBeachHour(hour(6).time, undefined)).toBe(false);
  });
});
