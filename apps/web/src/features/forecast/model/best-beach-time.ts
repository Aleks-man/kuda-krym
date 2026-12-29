import type { ForecastHour, ForecastSunTimes } from "@kuda-krym/contracts";
import { getCrimeaDateKey } from "./forecast-days";
import { formatForecastTime } from "./forecast-view";

const hourMs = 3_600_000;
const goodScore = 70; // Same threshold as the existing “Хорошие условия” score label.
const factorLabels: Record<string, string> = {
  waveHeight: "высота волны", windSpeed: "скорость ветра", windGust: "порывы ветра",
  waterTemperature: "температура воды", airTemperature: "температура воздуха",
  precipitationProbability: "вероятность осадков", precipitationAmount: "количество осадков",
  cloudCover: "облачность",
};
export type BestBeachTime = Readonly<{
  start: number | null; end: number | null; label: string; explanation: string;
}>;
const timestamp = (time: string) => new Date(time + "Z").getTime();

function missingData(hour: ForecastHour): boolean {
  return [hour.scores.sea, hour.scores.weather].some(score => score.score === null || score.coveragePercent < 100)
    || hour.marine.waveHeightMeters === null || hour.marine.seaSurfaceTemperatureCelsius === null
    || hour.weather.uvIndex == null;
}
function limitation(hour: ForecastHour): string | null {
  if ((hour.weather.weatherCode ?? 0) >= 95) return "гроза";
  if ((hour.weather.uvIndex ?? 0) >= 6) return "высокий УФ-индекс";
  if (hour.confidence.level === "LOW") return "низкая надёжность прогноза";
  const factors = [...hour.scores.sea.factors, ...hour.scores.weather.factors];
  const critical = factors.filter(factor => factor.name !== "cloudCover" && factor.score !== null);
  const weakest = critical.toSorted((a, b) => a.score! - b.score!)[0];
  if (weakest && weakest.score! < goodScore) return factorLabels[weakest.name]!;
  if (quality(hour) < goodScore) {
    const weakest = factors.filter(factor => factor.score !== null).toSorted((a, b) => a.score! - b.score!)[0];
    return weakest ? factorLabels[weakest.name]! : "оценка моря или погоды ниже комфортной";
  }
  return null;
}
export function isComfortableBeachHour(hour: ForecastHour): boolean {
  return !missingData(hour) && !limitation(hour);
}

function quality(hour: ForecastHour): number {
  return Math.min(hour.scores.sea.score ?? 0, hour.scores.weather.score ?? 0);
}

// Evaluate every original hourly measurement, including hours omitted by the compact timeline.
// A recommendation covers complete, consecutive forecast hours; it never bridges missing data.
export function findBestBeachTime(hours: readonly ForecastHour[], dateKey: string, sun: ForecastSunTimes | undefined, fromTime: string): BestBeachTime {
  const unavailable = (explanation: string): BestBeachTime => ({ start: null, end: null, label: "Подходящего времени пока нет", explanation });
  if (!sun) return unavailable("Недостаточно данных о восходе и закате для выбора дневного времени.");
  const sunrise = timestamp(sun.sunrise), sunset = timestamp(sun.sunset);
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunset <= sunrise) return unavailable("Недостаточно данных о световом дне.");
  const daylight = hours.filter(hour => {
    const start = timestamp(hour.time);
    return Number.isFinite(start) && start >= timestamp(fromTime) && start >= sunrise && start + hourMs <= sunset
      && getCrimeaDateKey(new Date(start)) === dateKey;
  }).toSorted((a, b) => timestamp(a.time) - timestamp(b.time));
  if (!daylight.length) return unavailable("В доступном прогнозе не осталось дневных часов. Посмотрите следующий день.");
  const candidates: ForecastHour[][] = [];
  for (let index = 0; index < daylight.length; index++) {
    const run: ForecastHour[] = [];
    for (let offset = index; offset < Math.min(index + 3, daylight.length); offset++) {
      const hour = daylight[offset]!;
      if (!isComfortableBeachHour(hour) || (run.length && timestamp(hour.time) !== timestamp(run.at(-1)!.time) + hourMs)) break;
      run.push(hour);
      if (run.length >= 2) candidates.push([...run]);
    }
  }
  const average = (run: ForecastHour[]) => run.reduce((sum, hour) => sum + quality(hour), 0) / run.length;
  const best = candidates.toSorted((a, b) => b.length - a.length
    || Math.min(...b.map(quality)) - Math.min(...a.map(quality)) || average(b) - average(a)
    || timestamp(a[0]!.time) - timestamp(b[0]!.time))[0];
  if (!best) {
    const complete = daylight.filter(hour => !missingData(hour));
    if (!complete.length) return unavailable("Недостаточно данных о море, погоде или УФ-индексе для выбора времени.");
    const leastLimited = complete.toSorted((a, b) => Number(Boolean(limitation(a))) - Number(Boolean(limitation(b))) || quality(b) - quality(a))[0]!;
    const reason = limitation(leastLimited);
    return unavailable(reason ? "Главное ограничение в доступные дневные часы — " + reason + "."
      : "Нет двух часов подряд с комфортными условиями и полными данными.");
  }
  const start = timestamp(best[0]!.time), end = timestamp(best.at(-1)!.time) + hourMs;
  const wind = Math.max(...best.map(hour => hour.weather.windSpeedMetersPerSecond));
  const wave = Math.max(...best.map(hour => hour.marine.waveHeightMeters!));
  const precipitation = Math.max(...best.map(hour => hour.weather.precipitationMillimeters));
  const endTime = new Date(end).toISOString().slice(0, 16);
  return { start, end, label: formatForecastTime(best[0]!.time) + "–" + formatForecastTime(endTime),
    explanation: "Ветер до " + wind.toFixed(1) + " м/с · волна до " + wave.toFixed(1) + " м · "
      + (precipitation > 0 ? "осадки до " + precipitation.toFixed(1) + " мм/ч" : "без осадков") };
}

export function isBestBeachHour(time: string, window: BestBeachTime | undefined): boolean {
  const start = timestamp(time);
  return window?.start != null && window.end != null && start >= window.start && start < window.end;
}
