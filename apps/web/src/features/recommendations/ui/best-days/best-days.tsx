"use client";

import { SearchSubmit } from "../search-submit/search-submit";

import { getActiveSeaConditions } from "../../model/sea-condition-mode";
import { TimeFields } from "../time-fields/time-fields";
import { SearchIntro } from "../search-intro/search-intro";
import { PriorityFields } from "../priority-fields/priority-fields";
import { WaveWarning } from "@/features/forecast/ui/wave-warning/wave-warning";
import { SeaConditionsFields } from "../sea-conditions/sea-conditions";
import { describeSeaConditionExclusions } from "../../model/sea-condition-labels";

import {
  apiErrorSchema,
  hasSeaConditions,
  bestDaysResponseSchema,
  coastalLocationListResponseSchema,
  type BestDaysQuery,
  type BestDaysResponse,
  type CoastalLocation,
} from "@kuda-krym/contracts";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { LocationSearchField } from "@/shared/ui/location-search-field/location-search-field";
import { AnimatedDetails } from "@/shared/ui/animated-details/animated-details";
import { formatForecastUpdatedAt } from "@/features/forecast/model/forecast-view";
import {
  readBestDaysSession,
  saveBestDaysSession,
} from "../../model/best-days-session";
import { priorityOptions, timePreferenceLabel } from "../../model/preference-options";
import formStyles from "../recommendation-preferences/recommendation-preferences.module.css";
import scoreStyles from "../recommendation-results/recommendation-results.module.css";
import styles from "./best-days.module.css";

const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Moscow",
  }).format(new Date(date + "T12:00Z"));
const timeLabel = (time: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Moscow",
  }).format(new Date(time));
const number = (value: number | null, digits = 0) =>
  value === null ? "—" : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(
    value,
  );

async function readResponse(response: Response) {
  const body: unknown = await response.json();
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(body);
    throw new Error(
      error.success ? error.data.error.message : "Не удалось загрузить прогноз",
    );
  }
  return body;
}

export function BestDays({ active }: { active: boolean }) {
  const [restored] = useState(readBestDaysSession);
  const [locations, setLocations] = useState<CoastalLocation[]>([]);
  const [place, setPlace] = useState(restored?.place ?? "");
  const [locationQuery, setLocationQuery] = useState<string | null>(null);
  const [query, setQuery] = useState<BestDaysQuery>(
    restored?.query ?? { priority: "calm_sea", time: "all_day" },
  );
  const [conditionsEnabled, setConditionsEnabled] = useState(restored?.conditionsEnabled ?? hasSeaConditions(restored?.query ?? {}));
  const activeConditions = getActiveSeaConditions(query, conditionsEnabled);
  const [conditionsValid, setConditionsValid] = useState(true);
  const [result, setResult] = useState<BestDaysResponse | null>(
    restored?.result ?? null,
  );
  const [resultSavedAt, setResultSavedAt] = useState<number | null>(
    restored?.resultSavedAt ?? null,
  );
  useEffect(() => {
    saveBestDaysSession({ place, query, conditionsEnabled, result, resultSavedAt });
  }, [place, query, conditionsEnabled, result, resultSavedAt]);
  const [error, setError] = useState<string | null>(null);
  const [locationsError, setLocationsError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!active || locations.length) return;
    const controller = new AbortController();
    fetch("/api/best-days", { signal: controller.signal })
      .then(readResponse)
      .then((body) => {
        const data = coastalLocationListResponseSchema.parse(body).data;
        setLocations(
          data.toSorted((a, b) => a.name.localeCompare(b.name, "ru")),
        );
        setLocationsError(data.length === 0);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLocationsError(true);
      });
    return () => controller.abort();
  }, [active, locations.length, retry]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (active && result)
      resultsRef.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [active, result]);
  function clearResult() {
    request.current?.abort();
    setLoading(false);
    setResult(null);
    setResultSavedAt(null);
    setError(null);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!place || loading || !conditionsValid || !event.currentTarget.checkValidity()) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const params = new URLSearchParams([
        ["place", place],
        ...Object.entries({ priority: query.priority, time: query.time, ...activeConditions })
          .filter(([, value]) => value !== undefined)
          .map(([key, value]) => [key, String(value)]),
      ]);
      const body = await readResponse(
        await fetch("/api/best-days?" + params, { signal: controller.signal }),
      );
      if (!controller.signal.aborted) {
        setResult(bestDaysResponseSchema.parse(body));
        setResultSavedAt(Date.now());
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error ? cause.message : "Не удалось подобрать дни",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  const emptyExplanation = result
    ? describeSeaConditionExclusions(result.conditionExclusions, result.query)
    : null;
  return (
    <>
      <SearchIntro mode="when" />
      <form className={formStyles.form} aria-busy={loading} onSubmit={submit}>
        {locations.length ? (
          <LocationSearchField
            label="Куда хотите поехать"
            placeholder="Выберите город или посёлок"
            name="destination"
            query={
              locationQuery ??
              locations.find((location) => location.slug === place)?.name ??
              ""
            }
            selectedValue={place}
            options={locations
              .filter((location) =>
                location.name
                  .toLocaleLowerCase("ru")
                  .replaceAll("ё", "е")
                  .includes(
                    (locationQuery ?? "")
                      .trim()
                      .toLocaleLowerCase("ru")
                      .replaceAll("ё", "е"),
                  ),
              )
              .map((location) => ({ id: location.slug, label: location.name }))}
            onQueryChange={(value) => {
              clearResult();
              setPlace("");
              setLocationQuery(value);
            }}
            onSelect={(option) => {
              clearResult();
              setPlace(option.id);
              setLocationQuery(null);
            }}
          />
        ) : (
          <div role="status">
            {locationsError ? (
              <>
                Не удалось загрузить места.{" "}
                <button
                  className={styles.retry}
                  type="button"
                  onClick={() => {
                    setLocationsError(false);
                    setRetry((value) => value + 1);
                  }}
                >
                  Повторить
                </button>
              </>
            ) : (
              "Загружаем места…"
            )}
          </div>
        )}
        <p className={styles.rangeNote}>
          Ближайшие 7 дней · дату выбирать не нужно
        </p>
        <TimeFields name="day-time" value={query.time} onChange={time => { clearResult(); setQuery(previous => ({ ...previous, time })); }} />
        <PriorityFields
          value={query.priority}
          conditions={activeConditions}
          name="day-priority"
          onChange={(priority) => {
            clearResult();
            setQuery((previous) => ({ ...previous, priority }));
          }}
        />
        <SeaConditionsFields
          onValidityChange={setConditionsValid}
          enabled={conditionsEnabled}
          onEnabledChange={enabled => { clearResult(); setConditionsEnabled(enabled); }}
          value={query}
          disabled={loading}
          onChange={(conditions) => {
            clearResult();
            setQuery((previous) => ({
              priority: previous.priority,
              time: previous.time,
              ...conditions,
            }));
          }}
        />
        <div className={formStyles.footer}>
          <SearchSubmit loading={loading} hint={!place ? "Выберите город или посёлок из списка — тогда можно будет подобрать дни." : !conditionsValid ? "Исправьте отмеченные параметры в блоке «Свои условия»." : undefined}>
            {loading ? "Сравниваем дни…" : "Найти подходящие дни"}
          </SearchSubmit>
          <p>
            {hasSeaConditions(activeConditions)
              ? "Найдём минимум 2 часа подряд с заданными параметрами в выбранное время суток. Пустые поля не ограничивают поиск."
              : "Найдём минимум 2 часа подряд с комфортными условиями в выбранное время суток."}
          </p>
        </div>
        {error ? (
          <div className={formStyles.error} role="alert">
            {error}
          </div>
        ) : null}
      </form>
      {result ? (
        <section
          ref={resultsRef}
          className={styles.results}
          aria-live="polite"
          aria-labelledby="best-days-results-title"
        >
          <header>
            <p>Результат подбора</p>
            <h3 id="best-days-results-title">
              {hasSeaConditions(result.query)
                ? "Дни по вашим условиям"
                : "Лучшие дни для поездки"}
            </h3>
            <span>
              {result.location.name} ·{" "}
              {hasSeaConditions(result.query)
                ? "По вашим условиям"
                : priorityOptions.find(
                    (option) => option.value === result.query.priority,
                  )?.label}
            </span>
          </header>
          <p className={styles.freshness}>
            Прогноз погоды обновлён:{" "}
            {formatForecastUpdatedAt(
              result.freshness.sources.weather.generatedAt,
            )}
            {result.freshness.sources.marine
              ? " · Море: " +
                formatForecastUpdatedAt(
                  result.freshness.sources.marine.generatedAt,
                )
              : ""}
          </p>
          {result.freshness.status === "STALE" ? (
            <p className={styles.warning}>
              Прогноз устарел — проверьте обновления перед поездкой.
            </p>
          ) : null}
          {result.data.length ? (
            <>
              <DayRows result={result} items={result.data.slice(0, 3)} />
              {result.data.length > 3 ? (
                <AnimatedDetails
                  className={styles.more}
                  summary={
                    <>
                      Все подходящие дни <span>{result.data.length}</span>
                    </>
                  }
                >
                  <DayRows result={result} items={result.data.slice(3)} />
                </AnimatedDetails>
              ) : null}
              <p className={styles.note}>
                {hasSeaConditions(result.query)
                  ? "Условия проверены для указанного промежутка отдыха."
                  : "Оценка относится к указанному промежутку отдыха."}{" "}
                Ветер и волна — максимальные за этот промежуток. Прогноз на
                дальние даты может измениться.
              </p>
            </>
          ) : (
            <div className={styles.empty}>
              <p role="status">
                {hasSeaConditions(result.query)
                  ? "По вашим условиям вариантов не найдено: в ближайшие семь дней нет двух часов подряд, соответствующих параметрам и требованиям к полноте прогноза. Попробуйте изменить ограничения, время или место."
                  : "В ближайшие семь дней не найдено двух часов подряд с комфортными условиями и достаточно полными данными о погоде и море. Попробуйте другое время или место."}
              </p>
              {emptyExplanation ? <p>{emptyExplanation}</p> : null}
              <Link
                className={styles.forecast}
                href={
                  "/coast/" +
                  encodeURIComponent(result.location.slug) +
                  "?from=recommendations#forecast-timeline-title"
                }
              >
                Посмотреть прогноз: {result.location.name}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}

function DayRows({
  result,
  items,
}: {
  result: BestDaysResponse;
  items: BestDaysResponse["data"];
}) {
  return (
    <div className={styles.rows}>
      <div className={styles.head} aria-hidden="true">
        <span>Дата</span>
        <span>{timePreferenceLabel}</span>
        <span>
          {hasSeaConditions(result.query) ? "Соответствие" : "Оценка"}
        </span>
        <span>Воздух / вода</span>
        <span>Волна</span>
        <span>Ветер</span>
        <span />
      </div>
      {items.map((day) => (
        <article className={styles.day} key={day.date}>
          <div className={styles.date}>
            <h4>{dateLabel(day.date)}</h4>
            <span>
              {new Intl.DateTimeFormat("ru-RU", {
                weekday: "long",
                timeZone: "Europe/Moscow",
              }).format(new Date(day.startsAt))}
            </span>
          </div>
          <div className={styles.time}>
            <span className={styles.mobileLabel}>{timePreferenceLabel}</span>
            <strong>
              {timeLabel(day.startsAt)}–{timeLabel(day.endsAt)}
            </strong>
          </div>
          <div className={styles.assessment}>
            {!hasSeaConditions(result.query) ? (
              <div
                className={scoreStyles.score}
                style={{ "--score": day.score } as CSSProperties}
                aria-label={"Общая оценка условий: " + day.score + " из 100"}
              >
                <strong>{day.score}</strong>
                <small>из 100</small>
              </div>
            ) : null}
            <div className={styles.status}>
              <span>
                {hasSeaConditions(result.query)
                  ? "Соответствует вашим условиям"
                  : day.limitation
                    ? "Ограничение: " + day.limitation.toLocaleLowerCase("ru")
                    : "Условия подходят"}
              </span>
              <WaveWarning height={day.conditions.waveHeightMeters} />
              {!hasSeaConditions(result.query) ? (
                <small>Уверенность: {day.confidencePercent}%</small>
              ) : null}
            </div>
          </div>
          <div className={styles.metric}>
            <span className={styles.mobileLabel}>Воздух / вода</span>
            <strong>
              {number(day.conditions.airTemperatureCelsius)}° /{" "}
              {number(day.conditions.seaSurfaceTemperatureCelsius)}°
            </strong>
          </div>
          <div className={styles.metric}>
            <span className={styles.mobileLabel}>Волна</span>
            <strong>{number(day.conditions.waveHeightMeters, 1)} м</strong>
          </div>
          <div className={styles.metric}>
            <span className={styles.mobileLabel}>Ветер</span>
            <strong>
              {number(day.conditions.windSpeedMetersPerSecond, 1)} м/с
            </strong>
          </div>
          <Link
            className={styles.forecast}
            href={
              "/coast/" +
              encodeURIComponent(result.location.slug) +
              "?from=recommendations&date=" +
              day.date +
              "#forecast-timeline-title"
            }
            aria-label={
              "Прогноз: " + result.location.name + ", " + dateLabel(day.date)
            }
          >
            Прогноз<span aria-hidden="true">→</span>
          </Link>
        </article>
      ))}
    </div>
  );
}
