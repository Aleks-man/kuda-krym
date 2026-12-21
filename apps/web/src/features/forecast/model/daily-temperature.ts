import type { DailyTemperature } from "@kuda-krym/contracts";
import { getCrimeaDateKey } from "./forecast-days";

export function selectTodayTemperature(
  days: readonly DailyTemperature[],
  now = new Date(),
): DailyTemperature | undefined {
  const today = getCrimeaDateKey(now);
  return days.find(day => day.date === today);
}

export function formatDailyTemperature(value: number): string {
  const rounded = Math.round(value);
  return rounded > 0 ? "+" + rounded + "°" : rounded < 0 ? "−" + Math.abs(rounded) + "°" : "0°";
}
