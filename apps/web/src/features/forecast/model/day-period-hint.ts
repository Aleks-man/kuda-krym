import type { ForecastHour, ForecastSunTimes } from "@kuda-krym/contracts";
import { isComfortableBeachHour, type BestBeachTime } from "./best-beach-time";

const hourMs = 3_600_000;
const timestamp = (time: string) => new Date(time + "Z").getTime();
function period(time: number): number {
  const localHour = new Date(time + 3 * hourMs).getUTCHours();
  return localHour < 12 ? 0 : localHour < 18 ? 1 : 2;
}
const labels = ["Утром", "Днём", "Вечером"];
const average = (hours: ForecastHour[], value: (hour: ForecastHour) => number) => hours.reduce((sum, hour) => sum + value(hour), 0) / hours.length;
const quality = (hour: ForecastHour) => Math.min(hour.scores.sea.score!, hour.scores.weather.score!);

// Compare full original hourly data, not the sampled cards. Missing readings suppress the claim.
// A ten-point lead must agree with the existing best interval and have a concrete explanation.
export function getDayPeriodHint(hours: readonly ForecastHour[], sun: ForecastSunTimes | undefined, fromTime: string, best: BestBeachTime | undefined): string | null {
  if (!sun || best?.start == null || best.end == null) return null;
  const sunrise = timestamp(sun.sunrise), sunset = timestamp(sun.sunset), from = timestamp(fromTime);
  if (![sunrise, sunset, from].every(Number.isFinite) || sunset <= sunrise || sunset - sunrise > 24 * hourMs) return null;
  const byTime = new Map(hours.map(hour => [timestamp(hour.time), hour]));
  const groups: ForecastHour[][] = [[], [], []];
  for (let time = Math.ceil(Math.max(sunrise, from) / hourMs) * hourMs; time + hourMs <= sunset; time += hourMs) {
    const hour = byTime.get(time);
    if (!hour || hour.confidence.level === "LOW" || [hour.scores.sea, hour.scores.weather].some(score => score.score === null || score.coveragePercent < 100)
      || hour.marine.waveHeightMeters === null || hour.marine.seaSurfaceTemperatureCelsius === null || hour.weather.uvIndex == null) return null;
    groups[period(time)]!.push(hour);
  }
  const ranked = groups.map((hours, index) => ({ hours, index, score: hours.length ? average(hours, quality) : 0 }))
    .filter(group => group.hours.length >= 2).toSorted((a, b) => b.score - a.score);
  const winner = ranked[0], alternative = ranked[1];
  if (!winner || !alternative || winner.score - alternative.score < 10 || !winner.hours.every(isComfortableBeachHour)
    || period(best.start) !== winner.index || period(best.end - 1) !== winner.index) return null;
  const improvement = (value: (hour: ForecastHour) => number) => average(alternative.hours, value) - average(winner.hours, value);
  const reasons: string[] = [];
  if (improvement(hour => hour.marine.waveHeightMeters!) >= 0.2 - 1e-9) reasons.push("море спокойнее");
  if (improvement(hour => hour.weather.windSpeedMetersPerSecond) >= 1.5) reasons.push("ветер слабее");
  if (improvement(hour => hour.weather.windGustMetersPerSecond) >= 2) reasons.push("порывы слабее");
  if (improvement(hour => hour.weather.precipitationProbabilityPercent) >= 15) reasons.push("ниже вероятность осадков");
  else if (improvement(hour => hour.weather.precipitationMillimeters) >= 0.3 - 1e-9) reasons.push("осадки слабее");
  const factorImprovement = (name: "airTemperature" | "waterTemperature") => {
    const factor = (hour: ForecastHour) => [...hour.scores.sea.factors, ...hour.scores.weather.factors].find(factor => factor.name === name)?.score;
    if ([...winner.hours, ...alternative.hours].some(hour => factor(hour) == null)) return 0;
    return average(winner.hours, hour => factor(hour)!) - average(alternative.hours, hour => factor(hour)!);
  };
  if (factorImprovement("airTemperature") >= 15) reasons.push("комфортнее температура воздуха");
  if (factorImprovement("waterTemperature") >= 15) reasons.push("комфортнее температура воды");
  if (!reasons.length) return null;
  return labels[winner.index] + " условия лучше: " + reasons.slice(0, 2).join(" и ") + ".";
}
