import type { DailyTemperature, ForecastHour } from "@kuda-krym/contracts";
import { getCrimeaDateKey, type ForecastDay } from "./forecast-days";
import { getForecastWeatherPresentation } from "./forecast-weather-presentation";

// A wet interval must not disappear behind a sunny midday icon.
const precipitationPriority: Record<string, number> = {
  thunder: 5, "freezing-rain": 4, "heavy-rain": 3,
  snow: 2, sleet: 2, rain: 2, precipitation: 1,
};

export function summarizeForecastDays(
  days: readonly ForecastDay[],
  hours: readonly ForecastHour[],
  dailyTemperatures: readonly DailyTemperature[],
) {
  const grouped = new Map<string, ForecastHour[]>();
  for (const hour of hours) {
    const date = getCrimeaDateKey(new Date(hour.time + "Z"));
    const group = grouped.get(date) ?? [];
    group.push(hour);
    grouped.set(date, group);
  }
  return days.map(day => {
    const dayHours = grouped.get(day.dateKey) ?? day.hours;
    const daily = dailyTemperatures.find(item => item.date === day.dateKey);
    const temperatures = dayHours.map(hour => hour.weather.temperatureCelsius);
    // Use unsampled upcoming hours for the icon, including precipitation between displayed hours.
    const upcoming = dayHours.filter(hour => hour.time >= day.hours[0]!.time);
    const waveHeights = (upcoming.length ? upcoming : dayHours).flatMap(hour =>
      hour.marine?.waveHeightMeters == null ? [] : [hour.marine.waveHeightMeters]);
    const representative = [...(upcoming.length ? upcoming : dayHours)].sort((a, b) => {
      const aPriority = precipitationPriority[getForecastWeatherPresentation(a).variant] ?? 0;
      const bPriority = precipitationPriority[getForecastWeatherPresentation(b).variant] ?? 0;
      return bPriority - aPriority || distanceFromNoon(a) - distanceFromNoon(b);
    })[0]!;
    const date = new Date(day.dateKey + "T12:00:00Z");
    return {
      ...day,
      maximumWaveHeightMeters: waveHeights.length ? Math.max(...waveHeights) : null,
      heading: day.label.startsWith("Сегодня") ? "Сегодня" : day.label.startsWith("Завтра") ? "Завтра"
        : new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" }).format(date),
      caption: new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" }).format(date),
      minimumCelsius: daily?.minimumCelsius ?? Math.min(...temperatures),
      maximumCelsius: daily?.maximumCelsius ?? Math.max(...temperatures),
      rangeFromHourly: !daily,
      weather: getForecastWeatherPresentation(representative),
    };
  });
}

function distanceFromNoon(hour: ForecastHour): number {
  const localHour = (new Date(hour.time + "Z").getUTCHours() + 3) % 24;
  return Math.abs(localHour - 12);
}
