import { WaveWarning } from "../wave-warning/wave-warning";
import type {
  CurrentWeather,
  DailyTemperature,
  ForecastFreshness,
  ForecastHour,
  ForecastSunTimes,
} from "@kuda-krym/contracts";

import { selectTodayTemperature, formatDailyTemperature } from "../../model/daily-temperature";

import { ForecastAutoRefresh } from "../forecast-auto-refresh/forecast-auto-refresh";
import { getCurrentWeatherPresentation, selectCurrentForecastHour } from "../../model/current-weather-presentation";
import { ConditionsIcon, hasConditionsIcon } from "../conditions-icon/conditions-icon";
import { formatPrecipitationAmount, precipitationAmountDescription } from "../../model/forecast-weather-presentation";
import { UvIndex } from "../uv-index/uv-index";
import { formatPressure, formatVisibility } from "../../model/weather-details";
import { isCrimeaDaylight } from "../../model/crimea-daylight";
import {
  formatForecastUpdatedAt,
  formatMeasurement,
} from "../../model/forecast-view";
import { ConditionScores } from "../condition-scores/condition-scores";
import { ForecastConfidence } from "../forecast-confidence/forecast-confidence";
import { ForecastProvenance } from "../forecast-provenance/forecast-provenance";
import { ForecastFreshnessNotice, MarineUnavailableNotice } from "../forecast-freshness-notice/forecast-freshness-notice";
import { ForecastTimeline } from "../forecast-timeline/forecast-timeline";
import styles from "./forecast-summary.module.css";

type ForecastSummaryProps = Readonly<{
  dailyTemperatures?: DailyTemperature[] | undefined;
  currentLabel: string;
  initialDate?: string;
  fromRecommendations?: boolean;
  currentWeather?: CurrentWeather | null;
  catalogHref: "/beaches" | "/coast";
  eyebrow: string;
  generatedAt: string;
  freshness: ForecastFreshness;
  hours: ForecastHour[];
  showMarine?: boolean;
  sunTimes: ForecastSunTimes[];
  title: string;
}>;

export function ForecastSummary({
  dailyTemperatures = [],
  currentLabel, initialDate, fromRecommendations,
  currentWeather,
  catalogHref,
  eyebrow,
  generatedAt,
  freshness,
  hours: forecastHours,
  showMarine = true,
  sunTimes,
  title,
}: ForecastSummaryProps) {
  const todayTemperature = selectTodayTemperature(dailyTemperatures);
  const current = selectCurrentForecastHour(forecastHours);
  const weather = currentWeather ?? current.weather;
  const conditionTime = currentWeather?.time ?? current.time;
  const isNight = currentWeather?.isDay == null ? !isCrimeaDaylight(conditionTime) : !currentWeather.isDay;
  const sky = getCurrentWeatherPresentation(weather, isNight);
  const specialIcon = hasConditionsIcon(sky.variant);

  return (
    <section className={styles.section} aria-labelledby="forecast-title"
      data-weather-updated-at={freshness.sources.weather.generatedAt}
      data-weather-available={Number.isFinite(weather.temperatureCelsius)}
      data-marine-updated-at={showMarine ? freshness.sources.marine?.generatedAt : undefined}
      data-marine-available={showMarine ? freshness.sources.marine !== null && current.marine.seaSurfaceTemperatureCelsius !== null && current.marine.waveHeightMeters !== null : undefined}
    >
      <ForecastAutoRefresh generatedAt={generatedAt} />
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2 id="forecast-title">{title}</h2>
        </div>
      </div>

      <ForecastFreshnessNotice freshness={freshness} />
      {showMarine && freshness.sources.marine === null ? <MarineUnavailableNotice /> : null}
      {showMarine ? <WaveWarning height={current.marine.waveHeightMeters} /> : null}

      <p className={styles.updated}>
        Обновлено{" "}
        <time dateTime={generatedAt}>{formatForecastUpdatedAt(generatedAt)}</time>
      </p>

      <div className={styles.now} role="region" aria-label="Погода сейчас">
        <div>
          <span
            aria-label={sky.label}
            className={styles.weatherIcon}
            data-sky={sky.variant}
            role="img"
          >
            {specialIcon ? <ConditionsIcon variant={sky.variant} /> : <>
            <i className={styles.sun} />
            <svg aria-hidden="true" className={styles.moon} viewBox="0 0 32 32">
              <path d="M24.8 21.6A11.3 11.3 0 0 1 10.4 7.2 11.4 11.4 0 1 0 24.8 21.6Z" />
              <path className={styles.moonStar} d="m24.7 5 .8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8.8-1.8Zm3.1 7.8.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5.5-1.1Z" />
            </svg>
            <i className={styles.cloud} />
            </>}
          </span>
          <span className={styles.currentMeta}>
            <span className={styles.skyStatus}>{currentWeather ? "Погода сейчас" : "Почасовой прогноз"}</span>
            <b>{currentLabel}</b>
            <span className={styles.skyStatus}>
              {sky.label} · облачность {weather.cloudCoverPercent}%
            </span>
          </span>
          <div className={styles.details}>
            <span>УФ-индекс <UvIndex value={weather.uvIndex} inverse /></span>
            <span>Давление {formatPressure(weather.surfacePressureHpa)}</span>
            <span>Видимость {formatVisibility(weather.visibilityMeters)}</span>
          </div>
          <div>
            <div className={styles.air} role="group" aria-label="Температура воздуха">
              <strong>{Math.round(weather.temperatureCelsius)}°</strong>
              <span>Ощущается как {formatMeasurement(weather.apparentTemperatureCelsius ?? null, "°C")}</span>
            </div>
            {todayTemperature ? (
              <p className={styles.dailyTemperature} aria-label="Температура сегодня">
                <span>Сегодня:</span>{" "}
                <span>мин. <b>{formatDailyTemperature(todayTemperature.minimumCelsius)}</b></span>{" · "}
                <span>макс. <b>{formatDailyTemperature(todayTemperature.maximumCelsius)}</b></span>
              </p>
            ) : null}
          </div>
        </div>
        <dl className={styles.summary}>
          {showMarine ? <div><dt>Вода</dt><dd>{formatMeasurement(current.marine.seaSurfaceTemperatureCelsius, "°C")}</dd></div> : null}
          {showMarine ? <div><dt>Волна</dt><dd>{formatMeasurement(current.marine.waveHeightMeters, "м", 1)}</dd></div> : null}
          <div><dt>Ветер</dt><dd>{formatMeasurement(weather.windSpeedMetersPerSecond, "м/с", 1)}</dd></div>
          <div><dt>Порывы</dt><dd>{formatMeasurement(weather.windGustMetersPerSecond, "м/с", 1)}</dd></div>
          <div><dt>{currentWeather ? `Осадки за ${Math.round(currentWeather.intervalSeconds / 60)} мин` : "Осадки за час"}</dt><dd title={precipitationAmountDescription}>{formatMeasurement(weather.precipitationMillimeters, "мм", weather.precipitationMillimeters > 0 && weather.precipitationMillimeters < 0.1 ? 2 : 1)}{weather.snowfallCentimeters != null && weather.snowfallCentimeters > 0 ? <small className={styles.snowfall}>Снег: {formatPrecipitationAmount(weather.snowfallCentimeters)} см</small> : null}</dd></div>
          {!showMarine ? <div><dt>Облачность</dt><dd>{weather.cloudCoverPercent}%</dd></div> : null}
          <div><dt>Влажность</dt><dd>{formatMeasurement(weather.relativeHumidityPercent ?? null, "%")}</dd></div>
        </dl>
      </div>

      {showMarine ? <ConditionScores scores={current.scores} /> : null}
      <ForecastTimeline key={currentLabel + (initialDate ?? "")} initialDate={initialDate} fromRecommendations={fromRecommendations} locationName={currentLabel} catalogHref={catalogHref} generatedAt={generatedAt} hours={forecastHours} dailyTemperatures={dailyTemperatures} showMarine={showMarine} sunTimes={sunTimes} />

      <ForecastConfidence confidence={current.confidence} />
      <ForecastProvenance generatedAt={generatedAt} showMarine={showMarine} />
    </section>
  );
}
