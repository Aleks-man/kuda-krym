import { describe, expect, it } from "vitest";
import { formatDailyTemperature, selectTodayTemperature } from "./daily-temperature";
const days = [
  { date: "2026-08-20", minimumCelsius: -4.4, maximumCelsius: 19.2 },
  { date: "2026-08-21", minimumCelsius: 8, maximumCelsius: 24 },
];
describe("daily temperature", () => {
  it("selects the Crimea date across UTC midnight", () => {
    expect(selectTodayTemperature(days, new Date("2026-08-20T20:59:00Z"))).toEqual(days[0]);
    expect(selectTodayTemperature(days, new Date("2026-08-20T21:00:00Z"))).toEqual(days[1]);
  });
  it("never substitutes yesterday or tomorrow when today's data is absent", () => {
    expect(selectTodayTemperature(days, new Date("2026-08-22T12:00:00Z"))).toBeUndefined();
    expect(selectTodayTemperature([], new Date("2026-08-20T12:00:00Z"))).toBeUndefined();
  });
  it.each([[19.2, "+19°"], [-4.4, "−4°"], [-0.4, "0°"], [0, "0°"], [0.6, "+1°"]])("formats %s as %s", (value, text) => {
    expect(formatDailyTemperature(value as number)).toBe(text);
  });
});
