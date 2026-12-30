import { WaveWarning } from "@/features/forecast/ui/wave-warning/wave-warning";
import { hasDangerousWaves } from "@/features/forecast/model/wave-warning";
import { describeSeaConditionExclusions } from "../../model/sea-condition-labels";
import { AnimatedDetails } from "@/shared/ui/animated-details/animated-details";
import type { RecommendationResponse } from "@kuda-krym/contracts";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, Ref } from "react";
import { formatForecastUpdatedAt } from "@/features/forecast/model/forecast-view";
import { formatMeasurement } from "../../model/recommendation-labels";
import {
  formatTravelDistance,
  formatTravelDuration,
} from "../../model/travel-labels";
import { RecommendationTravel } from "../recommendation-travel/recommendation-travel";
import styles from "./recommendation-results.module.css";

type RecommendationResultsProps = {
  result: RecommendationResponse;
  ref?: Ref<HTMLElement>;
};

type RecommendationItem = RecommendationResponse["data"][number];

const weakConditionLabels = {
  SEA: "Море менее спокойное",
  WEATHER: "Погода менее комфортная",
  WARM_WATER: "Вода прохладнее",
} as const;

export function RecommendationResults({ result, ref }: RecommendationResultsProps) {
  if (result.data.length === 0) {
    const explanation = describeSeaConditionExclusions(result.meta.conditionExclusions, result.context.conditions);
    return (
      <section ref={ref} className={styles.empty} role="status">
        {result.meta.timedOut
          ? "Не успели завершить проверку пляжей. Попробуйте повторить подбор."
          : result.context.conditions ? "По вашим условиям вариантов не найдено. Попробуйте изменить параметры." : "Для этих условий подходящих пляжей пока нет. Попробуйте изменить параметры."}
        {explanation ? <p>{explanation}</p> : null}
      </section>
    );
  }

  const featured = result.data.slice(0, 3);
  const alternatives = result.data.slice(3);

  return (
    <section
      ref={ref}
      aria-labelledby="recommendation-results-title"
      aria-live="polite"
      className={styles.results}
    >
      <header>
        <p>Результат подбора</p>
        <h3 id="recommendation-results-title">{result.context.conditions ? "Варианты по вашим условиям" : "Куда лучше поехать к морю"}</h3>
        {result.meta.timedOut ? (
          <p role="status">Не успели проверить все пляжи. Показаны варианты, для которых проверены дорога, погода и море. Можно повторить подбор.</p>
        ) : (
          <span>Проверили {result.meta.candidateCount} вариантов по дороге, погоде и морю.</span>
        )}
      </header>
      <div className={styles.grid}>
        {featured.map((item) => (
          <article className={styles.card} key={item.beach.id}>
            <div className={styles.visual}>
              {item.beach.coastalLocation?.coverImage ? (
                <Image
                  alt={item.beach.coastalLocation.coverImage.alt}
                  className={styles.image}
                  fill
                  sizes="(max-width: 900px) calc(100vw - 72px), 360px"
                  src={item.beach.coastalLocation.coverImage.url}
                />
              ) : (
                <span aria-hidden="true" className={styles.imageFallback} />
              )}
              <span aria-hidden="true" className={styles.imageShade} />
            </div>
            <div className={styles.cardHeader}>
              <span className={styles.position}>Вариант № {item.position}</span>
              {!result.context.conditions ? <div
                aria-label={`Общая оценка условий: ${item.score} из 100`}
                className={styles.score}
                style={{ "--score": item.score } as CSSProperties}
              >
                <strong>{item.score}</strong>
                <small>из 100</small>
              </div> : null}
            </div>
            <h4>{item.beach.coastalLocation?.name ?? item.beach.name}</h4>
            <p>{item.beach.name}</p>
            {result.context.conditions ? <p className={styles.suitable}>Соответствует вашим условиям</p> : null}
            <RecommendationTravel travel={item.travel} />
            <RecommendationFreshness item={item} showConfidence={!result.context.conditions} />
            <dl>
              <div><dt>Море</dt><dd>{formatMeasurement(item.conditions.seaSurfaceTemperatureCelsius, "°C")}</dd></div>
              <div><dt>Волна</dt><dd>{formatMeasurement(item.conditions.waveHeightMeters, "м", 1)}</dd></div>
              <div><dt>Воздух</dt><dd>{formatMeasurement(item.conditions.airTemperatureCelsius, "°C")}</dd></div>
              <div><dt>Ветер</dt><dd>{formatMeasurement(item.conditions.windSpeedMetersPerSecond, "м/с", 1)}</dd></div>
            </dl>
            <WaveWarning height={item.conditions.maximumWaveHeightMeters ?? item.conditions.waveHeightMeters} />
            <Link
              aria-label={`Открыть ${item.beach.coastalLocation ? `прогноз для ${item.beach.coastalLocation.name}` : `пляж ${item.beach.name}`}`}
              className={styles.cardLink}
              href={getRecommendationHref(item, result.context.date)}
            >
              {item.beach.coastalLocation ? "Открыть прогноз" : "Открыть пляж"}{" "}
              <span>→</span>
            </Link>
          </article>
        ))}
      </div>
      {alternatives.length > 0 ? (
        <AnimatedDetails className={styles.alternatives} summary={<>Показать остальные варианты<span>{alternatives.length}</span></>}>
          <ol>
            {alternatives.map((item) => {
              const weakConditions = result.context.conditions ? [] : getWeakConditions(item);
              const locationName =
                item.beach.coastalLocation?.name ?? item.beach.name;

              return (
                <li key={item.beach.id}>
                  <Link href={getRecommendationHref(item, result.context.date)}>
                    <span className={styles.alternativePosition}>
                      {item.position}
                    </span>
                    <span className={styles.alternativeName}>
                      <strong>{locationName}</strong>
                      <small>{item.beach.name}</small>
                      <AlternativeParameter item={item} priority={result.context.priority} />
                    </span>
                    <span className={styles.alternativeTravel}>
                      <strong>{formatTravelDuration(item.travel.durationMinutes)}</strong>
                      <small>{formatTravelDistance(item.travel.distanceMeters)}</small>
                    </span>
                    <span className={styles.alternativeConditions}>
                      {weakConditions.length > 0 ? (
                        weakConditions.map((condition) => (
                          <small className={styles.weak} key={condition}>
                            {condition}
                          </small>
                        ))
                      ) : (
                        <small className={styles.suitable}>{result.context.conditions ? "Соответствует вашим условиям" : "Условия подходят"}</small>
                      )}
                    </span>
                    {!result.context.conditions ? <strong
                      aria-label={`Общая оценка условий: ${item.score} из 100`}
                      className={styles.alternativeScore}
                      style={{ "--score": item.score } as CSSProperties}
                    >
                      {item.score}
                    </strong> : <span aria-hidden="true" />}
                    <span aria-hidden="true" className={styles.alternativeArrow}>
                      →
                    </span>
                  </Link>
                  <WaveWarning height={item.conditions.maximumWaveHeightMeters ?? item.conditions.waveHeightMeters} />
                  <AlternativeFreshness item={item} showConfidence={!result.context.conditions} />
                </li>
              );
            })}
          </ol>
        </AnimatedDetails>
      ) : null}
    </section>
  );
}

function getRecommendationHref(item: RecommendationItem, date: string) {
  const pathname = item.beach.coastalLocation
    ? `/coast/${item.beach.coastalLocation.slug}`
    : `/beaches/${item.beach.slug}`;
  return `${pathname}?${new URLSearchParams({ from: "recommendations", date })}#forecast-timeline-title`;
}

function getWeakConditions(item: RecommendationItem) {
  if (hasDangerousWaves(item.conditions.maximumWaveHeightMeters ?? item.conditions.waveHeightMeters)) return ["Опасное волнение"];
  return item.components
    .filter((component) => component.score !== null && component.score < 60)
    .map((component) => weakConditionLabels[component.name]);
}

function RecommendationFreshness({ item, showConfidence = true }: { item: RecommendationItem; showConfidence?: boolean }) {
  const freshness = item.freshness;
  if (!freshness) {
    return <span className={styles.freshness}>Время обновления прогноза неизвестно.</span>;
  }
  return (
    <span className={styles.freshness} role="note" aria-label="Свежесть прогноза">
      {freshness.status === "STALE" ? (
        <span className={styles.stale}>Прогноз устарел — уверенность снижена. Проверьте обновления перед поездкой.</span>
      ) : null}
      {showConfidence ? <span>Уверенность оценки: {item.confidencePercent}%</span> : null}
      <span>
        Погода обновлена:{" "}
        <time dateTime={freshness.sources.weather.generatedAt}>
          {formatForecastUpdatedAt(freshness.sources.weather.generatedAt)}
        </time>
      </span>
      {freshness.sources.marine ? (
        <span>
          Данные моря обновлены:{" "}
          <time dateTime={freshness.sources.marine.generatedAt}>
            {formatForecastUpdatedAt(freshness.sources.marine.generatedAt)}
          </time>
        </span>
      ) : null}
    </span>
  );
}

function AlternativeParameter({ item, priority }: {
  item: RecommendationItem;
  priority: RecommendationResponse["context"]["priority"];
}) {
  const c = item.conditions;
  const measure = (label: string, value: number | null, unit: string, digits = 0) =>
    value === null ? `${label}: нет данных` : `${label} ${formatMeasurement(value, unit, digits)}`;
  const text = priority === "CUSTOM" ? [measure("Вода", c.seaSurfaceTemperatureCelsius, "°C"), measure("Волны", c.waveHeightMeters, "м", 1), measure("Ветер", c.windSpeedMetersPerSecond, "м/с", 1)].join(" · ") : priority === "WARM_WATER"
    ? measure("Вода", c.seaSurfaceTemperatureCelsius, "°C")
    : priority === "CALM_SEA"
      ? measure("Волны", c.waveHeightMeters, "м", 1)
      : [
          measure("Воздух", c.airTemperatureCelsius, "°C"),
          measure("Ветер", c.windSpeedMetersPerSecond, "м/с", 1),
          measure("Вероятность осадков", c.precipitationProbabilityPercent, "%"),
        ].join(" · ");
  const source = priority === "COMFORT" ? item.freshness?.sources.weather : item.freshness?.sources.marine;

  return (
    <span className={styles.priorityParameter} title="Средние значения за выбранное время поездки">
      {text}
      {source?.status === "STALE" ? <span className={styles.stale}> · устаревшие данные</span> : null}
    </span>
  );
}

function AlternativeFreshness({ item, showConfidence = true }: { item: RecommendationItem; showConfidence?: boolean }) {
  const freshness = item.freshness;
  if (!freshness) return <p className={styles.alternativeNotice}>Свежесть данных неизвестна</p>;
  if (freshness.status === "FRESH") return null;
  const weatherStale = freshness.sources.weather.status === "STALE";
  const marineStale = freshness.sources.marine?.status === "STALE";
  const label = weatherStale && marineStale
    ? "Прогноз не обновился"
    : weatherStale ? "Погода не обновилась" : marineStale ? "Данные моря не обновились" : "Прогноз не обновился";

  return (
    <AnimatedDetails className={styles.alternativeNotice} summary={label}>
      <RecommendationFreshness item={item} showConfidence={showConfidence} />
    </AnimatedDetails>
  );
}
