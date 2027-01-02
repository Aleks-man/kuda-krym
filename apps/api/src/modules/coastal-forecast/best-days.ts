import { hasSeaConditions, type SeaConditionKey } from "@kuda-krym/contracts";
import { getSeaConditionFailures } from "../recommendations/conditions/sea-condition-matcher.js";
import type {
  BestDaysQuery,
  BestDaysResponse,
  CoastalForecast,
  ForecastHour,
} from "@kuda-krym/contracts";
import { recommendationVisitWindows as visitWindows } from "@kuda-krym/contracts";
import { createCandidateWindowSummary } from "../recommendations/summaries/candidate-window-summarizer.js";
import { scoreRecommendationCandidate } from "../recommendations/ranking/score-recommendation-candidate.js";

const hourMs = 3_600_000;
const instant = (value: string) =>
  Date.parse(value.endsWith("Z") ? value : value + "Z");
const dateKey = (time: number) =>
  new Date(time + 3 * hourMs).toISOString().slice(0, 10);
const priorities = {
  calm_sea: "CALM_SEA",
  warm_water: "WARM_WATER",
  comfort: "COMFORT",
} as const;
const factorLabels: Record<string, string> = {
  waveHeight: "Волнение моря",
  windSpeed: "Ветер",
  windGust: "Порывы ветра",
  waterTemperature: "Температура воды",
  airTemperature: "Температура воздуха",
  precipitationProbability: "Вероятность осадков",
  precipitationAmount: "Осадки",
  cloudCover: "Облачность",
};

// A good average must never hide an uncomfortable or incomplete hour in the visit.
function suitable(hour: ForecastHour, query: BestDaysQuery): boolean {
  if (hasSeaConditions(query)) return true;
  return (
    hour.confidence.level !== "LOW" &&
    hour.weather.uvIndex != null &&
    hour.weather.uvIndex < 6 &&
    (hour.weather.weatherCode ?? 0) < 95 &&
    hour.marine.waveHeightMeters !== null &&
    hour.marine.seaSurfaceTemperatureCelsius !== null &&
    [hour.scores.sea, hour.scores.weather].every(
      (score) =>
        score.coveragePercent === 100 &&
        score.score !== null &&
        score.score >= 70 &&
        score.factors.every(
          (factor) =>
            factor.name === "cloudCover" ||
            (factor.score !== null && factor.score >= 70),
        ),
    )
  );
}

export function findBestDays(
  forecast: CoastalForecast,
  query: BestDaysQuery,
  now = new Date(),
): BestDaysResponse {
  const response: BestDaysResponse = {
    location: forecast.location,
    generatedAt: now.toISOString(),
    freshness: forecast.freshness,
    query,
    data: [],
  };
  const exclusions = new Set<SeaConditionKey>();
  const custom = hasSeaConditions(query);
  if (!custom && !forecast.freshness.sources.marine) return response;
  const today = dateKey(now.getTime());
  const lastDay = dateKey(Date.parse(today + "T00:00:00Z") + 6 * 24 * hourMs);
  const window = visitWindows[query.time];
  const candidate = {
    id: forecast.location.id,
    slug: forecast.location.slug,
    name: forecast.location.name,
    ...forecast.location.weatherCoordinates,
    surface: "UNKNOWN",
    childSuitability: "UNKNOWN",
  } as const;
  const sorted = forecast.hourly
    .filter((hour) => Number.isFinite(instant(hour.time)))
    .sort((a, b) => instant(a.time) - instant(b.time));
  const byTime = new Map(sorted.map((hour) => [instant(hour.time), hour]));
  for (const sun of forecast.sunTimes) {
    if (sun.date < today || sun.date > lastDay) continue;
    const from = Math.max(
      now.getTime(),
      instant(sun.sunrise),
      Date.parse(sun.date + "T" + window.startsAt + ":00+03:00"),
    );
    const until = Math.min(
      instant(sun.sunset),
      Date.parse(sun.date + "T" + window.endsAt + ":00+03:00"),
    );
    const hours = sorted.filter(
      (hour) =>
        dateKey(instant(hour.time)) === sun.date &&
        instant(hour.time) >= from &&
        instant(hour.time) + hourMs <= until,
    );
    const choices: { item: BestDaysResponse["data"][number]; count: number }[] =
      [];
    for (let i = 0; i < hours.length; i++) {
      const run: ForecastHour[] = [];
      for (let j = i; j < Math.min(i + 3, hours.length); j++) {
        const hour = hours[j]!;
        const failed = getSeaConditionFailures(
          hour,
          query,
          byTime.get(instant(hour.time) + hourMs),
        );
        for (const key of failed) exclusions.add(key);
        if (
          failed.length > 0 ||
          !suitable(hour, query) ||
          (run.length &&
            instant(hour.time) !== instant(run.at(-1)!.time) + hourMs)
        )
          break;
        run.push(hour);
        if (run.length < 2) continue;
        const startsAt = new Date(instant(run[0]!.time)).toISOString();
        const endsAt = new Date(instant(hour.time) + hourMs).toISOString();
        const summary = createCandidateWindowSummary(
          candidate,
          { startsAt, endsAt },
          run,
          forecast.freshness,
          now,
        );
        // Custom filters use fixed comfort weights; safety and factor scores stay unchanged.
        const ranked = scoreRecommendationCandidate(
          summary,
          custom ? "CUSTOM" : priorities[query.priority],
        );
        if (!ranked || (!custom && ranked.score < 70)) continue;
        const factors = run
          .flatMap((h) => [
            ...h.scores.sea.factors,
            ...h.scores.weather.factors,
          ])
          .filter((factor) => factor.score !== null)
          .sort((a, b) => a.score! - b.score!);
        const weakest = factors[0];
        const a = ranked.averages;
        choices.push({
          count: run.length,
          item: {
            date: sun.date,
            startsAt,
            endsAt,
            score: ranked.score,
            confidencePercent: Math.min(
              ranked.confidencePercent,
              ...run.map((h) => h.confidence.score),
            ),
            limitation:
              weakest && weakest.score! < 85
                ? (factorLabels[weakest.name] ?? null)
                : null,
            conditions: {
              airTemperatureCelsius: a.airTemperatureCelsius!,
              seaSurfaceTemperatureCelsius: a.seaSurfaceTemperatureCelsius!,
              waveHeightMeters: run.some(
                (h) => h.marine.waveHeightMeters !== null,
              )
                ? Math.max(
                    ...run.flatMap((h) =>
                      h.marine.waveHeightMeters === null
                        ? []
                        : [h.marine.waveHeightMeters],
                    ),
                  )
                : null,
              windSpeedMetersPerSecond: Math.max(
                ...run.map((h) => h.weather.windSpeedMetersPerSecond),
              ),
            },
          },
        });
      }
    }
    const best = choices.sort(
      (a, b) =>
        b.count - a.count ||
        (!custom ? b.item.score - a.item.score : 0) ||
        (!custom ? b.item.confidencePercent - a.item.confidencePercent : 0) ||
        a.item.startsAt.localeCompare(b.item.startsAt),
    )[0];
    if (best) response.data.push(best.item);
  }
  response.data.sort(
    (a, b) =>
      (!custom ? b.score - a.score : 0) ||
      (!custom ? b.confidencePercent - a.confidencePercent : 0) ||
      a.startsAt.localeCompare(b.startsAt),
  );
  if (custom) response.conditionExclusions = [...exclusions];
  return response;
}
