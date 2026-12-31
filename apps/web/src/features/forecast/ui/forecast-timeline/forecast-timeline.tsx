"use client";

import { WaveWarning } from "../wave-warning/wave-warning";
import Link from "next/link";

import type { DailyTemperature, ForecastHour, ForecastSunTimes } from "@kuda-krym/contracts";
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { summarizeForecastDays } from "../../model/forecast-day-summary";
import { formatDailyTemperature } from "../../model/daily-temperature";
import { findBestBeachTime, isBestBeachHour } from "../../model/best-beach-time";
import { getDayPeriodHint } from "../../model/day-period-hint";
import { BestBeachTime } from "../best-beach-time/best-beach-time";
import { UvIndex } from "../uv-index/uv-index";
import { getForecastWeatherPresentation, precipitationAmountDescription } from "../../model/forecast-weather-presentation";
import { ConditionsIcon } from "../conditions-icon/conditions-icon";
import { formatForecastDateOption, selectForecastDays } from "../../model/forecast-days";
import { formatForecastTime, formatForecastUpdatedAt, formatMeasurement } from "../../model/forecast-view";
import styles from "./forecast-timeline.module.css";

type Props = Readonly<{ locationName: string; initialDate?: string; fromRecommendations?: boolean; catalogHref: "/beaches" | "/coast"; generatedAt: string; hours: ForecastHour[]; dailyTemperatures: DailyTemperature[]; showMarine?: boolean; sunTimes: ForecastSunTimes[] }>;
type DragState = { pointerId: number; startX: number; scrollLeft: number };

export function ForecastTimeline({ initialDate, fromRecommendations, locationName, catalogHref, generatedAt, hours, dailyTemperatures, showMarine = true, sunTimes }: Props) {
  const days = useMemo(() => selectForecastDays(hours), [hours]);
  const daySummaries = useMemo(() => summarizeForecastDays(days, hours, dailyTemperatures), [days, hours, dailyTemperatures]);
  const beachWindows = useMemo(() => new Map(showMarine ? days.map(day => [day.dateKey,
    findBestBeachTime(hours, day.dateKey, sunTimes.find(sun => sun.date === day.dateKey), day.hours[0]!.time),
  ] as const) : []), [days, hours, sunTimes, showMarine]);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const initialSelectionRef = useRef<string | undefined>(undefined);
  const scrollTargetRef = useRef<number | null>(null);
  const dragRef = useRef<DragState>({ pointerId: -1, startX: 0, scrollLeft: 0 });
  const [selectedDate, setSelectedDate] = useState(() => days.find(day => day.dateKey === initialDate)?.dateKey ?? days[0]?.dateKey ?? "");
  const selectedDay = days.find((day) => day.dateKey === selectedDate) ?? days[0];
  useEffect(() => {
    if (initialDate && initialSelectionRef.current !== initialDate && days.some(day => day.dateKey === initialDate)) {
      initialSelectionRef.current = initialDate;
      scrollTargetRef.current = scrollToDay(scrollerRef.current, initialDate, "instant");
    }
  }, [initialDate, days]);
  useEffect(() => {
    const strip = dayStripRef.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!strip || !selected) return;
    const stripBox = strip.getBoundingClientRect();
    const buttonBox = selected.getBoundingClientRect();
    if (buttonBox.left < stripBox.left) strip.scrollLeft -= stripBox.left - buttonBox.left;
    else if (buttonBox.right > stripBox.right) strip.scrollLeft += buttonBox.right - stripBox.right;
  }, [selectedDay?.dateKey]);
  if (!selectedDay) return null;
  const selectedSunTimes = sunTimes.find((item) => item.date === selectedDay.dateKey);

  const timelineHours = days.flatMap((day) => day.hours.map((hour) => ({ dateKey: day.dateKey, hour })));
  const temperatures = timelineHours.map(({ hour }) => hour.weather.temperatureCelsius);
  const minimumTemperature = Math.min(...temperatures);
  const maximumTemperature = Math.max(...temperatures);

  return (
    <section className={styles.section} aria-labelledby="forecast-timeline-title">
      <div className={styles.heading}>
        <p className={styles.eyebrow}>Почасовой прогноз</p>
        <h3 id="forecast-timeline-title">Прогноз на неделю</h3>
      </div>
      <div aria-label="День прогноза" className={styles.dayStrip} ref={dayStripRef} role="group">
        <input name="forecastDate" type="hidden" value={selectedDay.dateKey} />
        {daySummaries.map(day => (
          <button
            aria-label={formatForecastDateOption(day.dateKey)}
            aria-describedby={"forecast-day-" + day.dateKey}
            aria-pressed={day.dateKey === selectedDay.dateKey}
            className={styles.dayButton}
            data-date={day.dateKey}
            key={day.dateKey}
            onClick={() => {
              setSelectedDate(day.dateKey);
              scrollTargetRef.current = scrollToDay(scrollerRef.current, day.dateKey);
            }}
            type="button"
          >
            <span hidden id={"forecast-day-" + day.dateKey}>{day.weather.label + "; мин. " + formatDailyTemperature(day.minimumCelsius) + "; макс. " + formatDailyTemperature(day.maximumCelsius) + (day.rangeFromHourly ? "; по доступным часам" : "")}</span>
            <span className={styles.dayName}>{day.heading}</span>
            <time className={styles.dayCaption} dateTime={day.dateKey}>{day.caption}</time>
            <span aria-label={day.weather.label} className={styles.dayIcon} role="img" title={"В течение дня: " + day.weather.label}>
              <ConditionsIcon variant={day.weather.variant} />
            </span>
            <span className={styles.dayRange} title={day.rangeFromHourly ? "Мин./макс. по доступным часам" : "Минимальная и максимальная температура за сутки"}>
              <span>{formatDailyTemperature(day.minimumCelsius)}</span>
              <strong>{formatDailyTemperature(day.maximumCelsius)}</strong>
            </span>
          </button>
        ))}
      </div>
      <section aria-label={selectedDay.label} className={styles.day} id="forecast-days-timeline">
        <header>
          <span className={styles.location}>{locationName}</span>
          <p className={styles.updated}>Обновлено <time dateTime={generatedAt}>{formatForecastUpdatedAt(generatedAt)}</time></p>
        </header>
        {selectedSunTimes ? <SunTimes value={selectedSunTimes} /> : null}
        <p aria-label="Просматриваемый день" aria-atomic="true" className={styles.viewedDate} role="status">
          <time dateTime={selectedDay.dateKey}>{formatForecastDateOption(selectedDay.dateKey)}</time>
        </p>
        {showMarine ? <WaveWarning height={daySummaries.find(day => day.dateKey === selectedDay.dateKey)?.maximumWaveHeightMeters} /> : null}
        {beachWindows.get(selectedDay.dateKey) ? <BestBeachTime value={beachWindows.get(selectedDay.dateKey)!} periodHint={getDayPeriodHint(hours, selectedSunTimes, selectedDay.hours[0]!.time, beachWindows.get(selectedDay.dateKey))} /> : null}
        <div
          aria-label="Почасовой прогноз: прокрутка по времени"
          className={styles.scroller}
          onPointerCancel={(event) => endDragging(event, dragRef)}
          onPointerDown={(event) => {
            scrollTargetRef.current = null;
            startDragging(event, dragRef);
          }}
          onWheel={() => { scrollTargetRef.current = null; }}
          onKeyDown={() => { scrollTargetRef.current = null; }}
          onPointerMove={(event) => moveTimeline(event, dragRef)}
          onPointerUp={(event) => endDragging(event, dragRef)}
          onScroll={(event) => {
            if (scrollTargetRef.current !== null) {
              if (Math.abs(event.currentTarget.scrollLeft - scrollTargetRef.current) > 1) return;
              scrollTargetRef.current = null;
            }
            const dateKey = getVisibleDate(event.currentTarget);
            if (dateKey && dateKey !== selectedDate) setSelectedDate(dateKey);
          }}
          onScrollEnd={(event) => {
            scrollTargetRef.current = null;
            const dateKey = getVisibleDate(event.currentTarget);
            if (dateKey) setSelectedDate(dateKey);
          }}
          ref={scrollerRef}
          tabIndex={0}
        >
          <div className={styles.timeline}>
            {timelineHours.map(({ dateKey, hour }, index) => (
              <MemoForecastHourCard
                dateKey={dateKey}
                hour={hour}
                isRecommended={isBestBeachHour(hour.time, beachWindows.get(dateKey))}
                isDayStart={index > 0 && timelineHours[index - 1]?.dateKey !== dateKey}
                key={`${dateKey}-${hour.time}`}
                maximumTemperature={maximumTemperature}
                minimumTemperature={minimumTemperature}
                showMarine={showMarine}
              />
            ))}
          </div>
        </div>
        <footer>
          <Link className={styles.back} href={fromRecommendations ? "/#preferences" : catalogHref}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 4-5 5 5 5M4 9h10a6 6 0 0 1 0 12h-3" />
            </svg>
            {fromRecommendations ? "Назад к подбору" : catalogHref === "/beaches" ? "Назад к выбору пляжа" : "Назад к выбору населённого пункта"}
          </Link>
        </footer>
      </section>
    </section>
  );
}

function SunTimes({ value }: Readonly<{ value: ForecastSunTimes }>) {
  return (
    <div aria-label="Восход и закат солнца" className={styles.sunTimes}>
      <SunTimeEvent kind="sunrise" label="Восход" time={value.sunrise} />
      <SunTimeEvent kind="sunset" label="Закат" time={value.sunset} />
    </div>
  );
}

function SunTimeEvent({
  kind,
  label,
  time,
}: Readonly<{ kind: "sunrise" | "sunset"; label: string; time: string }>) {
  return (
    <span className={styles.sunTime} data-kind={kind}>
      <svg aria-hidden="true" className={styles.sunTimeIcon} viewBox="0 0 24 24">
        <path d="M5 17h14M8 17a4 4 0 0 1 8 0M12 6v3M5.5 10l2 2M18.5 10l-2 2" />
      </svg>
      <small>{label}</small>
      <strong><time dateTime={`${time}Z`}>{formatForecastTime(time)}</time></strong>
    </span>
  );
}

function scrollToDay(scroller: HTMLDivElement | null, dateKey: string, behavior: ScrollBehavior = "smooth") {
  const target = scroller?.querySelector<HTMLElement>(`[data-date="${dateKey}"]`);
  if (!scroller || !target) return null;
  const left = Math.min(target.offsetLeft + target.clientLeft, scroller.scrollWidth - scroller.clientWidth);
  scroller.scrollTo({ behavior, left });
  return left;
}

function getVisibleDate(scroller: HTMLDivElement) {
  const targetX = scroller.scrollLeft + Math.min(80, scroller.clientWidth / 3);
  const cards = Array.from(scroller.querySelectorAll<HTMLElement>("[data-date]"));
  return cards.find((card) => card.offsetLeft + card.offsetWidth > targetX)?.dataset.date;
}

function startDragging(event: ReactPointerEvent<HTMLDivElement>, dragRef: RefObject<DragState>) {
  if (event.pointerType !== "mouse" || event.button !== 0) return;
  Object.assign(dragRef.current, { pointerId: event.pointerId, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft });
  event.currentTarget.setPointerCapture(event.pointerId);
  event.currentTarget.dataset.dragging = "true";
}

function moveTimeline(event: ReactPointerEvent<HTMLDivElement>, dragRef: RefObject<DragState>) {
  if (dragRef.current.pointerId !== event.pointerId) return;
  event.preventDefault();
  event.currentTarget.scrollLeft = dragRef.current.scrollLeft - (event.clientX - dragRef.current.startX);
}

function endDragging(event: ReactPointerEvent<HTMLDivElement>, dragRef: RefObject<DragState>) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  dragRef.current.pointerId = -1;
  delete event.currentTarget.dataset.dragging;
}

type CardProps = Readonly<{ dateKey: string; hour: ForecastHour; isDayStart: boolean; isRecommended: boolean; maximumTemperature: number; minimumTemperature: number; showMarine: boolean }>;

const MemoForecastHourCard = memo(ForecastHourCard);

function ForecastHourCard({ dateKey, hour, isDayStart, isRecommended, maximumTemperature, minimumTemperature, showMarine }: CardProps) {
  const weather = getForecastWeatherPresentation(hour);
  const temperaturePosition = getTemperaturePosition(hour.weather.temperatureCelsius, minimumTemperature, maximumTemperature);
  const isStrongWind = hour.weather.windSpeedMetersPerSecond >= 11;
  const isStrongGust = hour.weather.windGustMetersPerSecond >= 14;
  return (
    <article aria-label={isRecommended ? "Подходящее время для пляжа: " + formatForecastTime(hour.time) : undefined} className={styles.hour} data-best-time={isRecommended || undefined} data-date={dateKey} data-day-start={isDayStart || undefined}>
      <time dateTime={`${hour.time}Z`}>{formatForecastTime(hour.time)}</time>
      <div className={styles.weatherGroup}>
        <span aria-label={weather.label} className={styles.weatherSymbol} data-weather={weather.variant} role="img">
          <ConditionsIcon variant={weather.variant} />
        </span>
        <small className={styles.weatherLabel}>{weather.label}</small>
        {weather.precipitation || weather.snowfall ? (
          <small className={styles.precipitation} title={precipitationAmountDescription}>
            {weather.precipitation}
            {weather.snowfall ? <span>{weather.snowfall}</span> : null}
          </small>
        ) : null}
      </div>
      <div className={styles.temperature}>
        <strong>{Math.round(hour.weather.temperatureCelsius)}°</strong>
        <span aria-hidden="true" className={styles.temperatureScale}><i style={{ width: `${temperaturePosition}%` }} /></span>
      </div>
      <dl className={styles.metrics}>
        {showMarine ? <div><dt>Вода</dt><dd>{formatMeasurement(hour.marine.seaSurfaceTemperatureCelsius, "°C")}</dd></div> : null}
        {showMarine ? <div><dt>Волна</dt><dd>{formatMeasurement(hour.marine.waveHeightMeters, "м", 1)}</dd></div> : null}
        <div><dt>УФ-индекс</dt><dd><UvIndex value={hour.weather.uvIndex} /></dd></div>
        <div><dt><span className={styles.fullMetricLabel}>Вероятность осадков</span><span className={styles.compactMetricLabel}>Осадки</span></dt><dd>{hour.weather.precipitationProbabilityPercent}%</dd></div>
      </dl>
      <div
        aria-label={`Ветер с ${formatWindDirectionName(hour.weather.windDirectionDegrees)}`}
        className={styles.wind}
        data-strong={isStrongWind || isStrongGust || undefined}
        title={`${formatWindDirection(hour.weather.windDirectionDegrees)} — ветер с ${formatWindDirectionName(hour.weather.windDirectionDegrees)}`}
      >
        <div className={styles.windDirection} data-strong={isStrongWind || undefined}>
          <span
            aria-hidden="true"
            style={{ "--wind-direction": `${hour.weather.windDirectionDegrees + 180}deg` } as CSSProperties}
          >
            ↑
          </span>
          <small>{formatWindDirection(hour.weather.windDirectionDegrees)}</small>
        </div>
        <div className={styles.windDetails}>
          <small>Ветер</small>
          <strong className={styles.windSpeed} data-strong={isStrongWind || undefined}>{hour.weather.windSpeedMetersPerSecond.toFixed(1)} м/с</strong>
        </div>
        <small className={styles.windGust} data-strong={isStrongGust || undefined}>Порывы {hour.weather.windGustMetersPerSecond.toFixed(1)} м/с</small>
      </div>
      <div className={styles.confidence}><span>Надёжность прогноза</span><strong>{hour.confidence.score}%</strong></div>
    </article>
  );
}

function getTemperaturePosition(value: number, minimum: number, maximum: number) {
  if (minimum === maximum) return 55;
  return 18 + ((value - minimum) / (maximum - minimum)) * 72;
}

function formatWindDirection(degrees: number) {
  const directions = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"] as const;
  return directions[Math.round(degrees / 45) % directions.length];
}

function formatWindDirectionName(degrees: number) {
  const directions = [
    "севера",
    "северо-востока",
    "востока",
    "юго-востока",
    "юга",
    "юго-запада",
    "запада",
    "северо-запада",
  ] as const;
  return directions[Math.round(degrees / 45) % directions.length];
}
