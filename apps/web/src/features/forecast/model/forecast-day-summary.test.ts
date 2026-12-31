import type { ForecastHour } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import { selectForecastDays } from "./forecast-days";
import { summarizeForecastDays } from "./forecast-day-summary";

function hour(time: string, temperatureCelsius: number, weatherCode = 0): ForecastHour {
  return { time, weather: { temperatureCelsius, weatherCode, cloudCoverPercent: 0,
    precipitationMillimeters: 0, precipitationProbabilityPercent: 0 } } as ForecastHour;
}
const now = new Date("2026-08-20T08:30:00Z");

describe("daily strip summaries", () => {
  it("uses provider daily extremes instead of a partial today's forecast", () => {
    const hours = [hour("2026-08-20T09:00", 21), hour("2026-08-20T11:00", 23)];
    const [day] = summarizeForecastDays(selectForecastDays(hours, now), hours,
      [{ date: "2026-08-20", minimumCelsius: 12, maximumCelsius: 27 }]);
    expect(day).toMatchObject({ heading: "Сегодня", minimumCelsius: 12, maximumCelsius: 27, rangeFromHourly: false });
  });
  it("falls back to all available hours including hours omitted from the timeline", () => {
    const hours = Array.from({ length: 24 }, (_, i) => hour("2026-08-20T" + String(i).padStart(2, "0") + ":00", i === 17 ? 35 : i === 0 ? -2 : 20));
    const days = selectForecastDays(hours, now);
    expect(days[0]!.hours.some(item => item.time.endsWith("T17:00"))).toBe(false);
    expect(summarizeForecastDays(days, hours, [])[0]).toMatchObject({ minimumCelsius: -2, maximumCelsius: 35, rangeFromHourly: true });
  });
  it("groups midnight by Crimea date and labels tomorrow", () => {
    const hours = [hour("2026-08-20T20:00", 20), hour("2026-08-20T21:00", 10)];
    const days = summarizeForecastDays(selectForecastDays(hours, now), hours, []);
    expect(days.map(day => [day.dateKey, day.heading, day.minimumCelsius])).toEqual([
      ["2026-08-20", "Сегодня", 20], ["2026-08-21", "Завтра", 10],
    ]);
  });
  it("shows upcoming snow above freezing, including an unsampled interval", () => {
    const hours = Array.from({ length: 24 }, (_, i) => hour("2026-08-20T" + String(i).padStart(2, "0") + ":00", 2, i === 17 ? 73 : 0));
    expect(summarizeForecastDays(selectForecastDays(hours, now), hours, [])[0]!.weather.variant).toBe("snow");
  });
  it("does not show past precipitation as an upcoming day's icon", () => {
    const hours = [hour("2026-08-20T01:00", 10, 95), hour("2026-08-20T09:00", 20)];
    expect(summarizeForecastDays(selectForecastDays(hours, now), hours, [])[0]!.weather.variant).toBe("clear");
  });
  it("prefers a daytime sky over a dry night's icon and handles no forecast", () => {
    const hours = [hour("2026-08-21T00:00", 10), hour("2026-08-21T09:00", 20)];
    expect(summarizeForecastDays(selectForecastDays(hours, now), hours, [])[0]!.weather.variant).toBe("clear");
    expect(summarizeForecastDays([], [], [])).toEqual([]);
  });
});

it("keeps high-wave peaks between displayed hours visible in the day warning", () => {
  const hours = Array.from({length:24},(_,i) => ({...hour("2026-08-20T" + String(i).padStart(2,"0") + ":00",26), marine:{seaSurfaceTemperatureCelsius:25,waveHeightMeters:i===17?5:0.3,waveDirectionDegrees:0,wavePeriodSeconds:4}}));
  const days = selectForecastDays(hours,now);
  expect(days[0]!.hours.some(h => h.marine.waveHeightMeters===5)).toBe(false);
  expect(summarizeForecastDays(days,hours,[])[0]!.maximumWaveHeightMeters).toBe(5);
});
