"use client";

import { SeaConditionsIcon } from "./sea-conditions-icon";
import { useId } from "react";
import {
  dryWeatherCriteria,
  pickSeaConditions,
  seaConditionKeys,
  seaConditionLimits,
  type SeaConditions,
  type SeaConditionKey,
} from "@kuda-krym/contracts";
import { AnimatedDetails } from "@/shared/ui/animated-details/animated-details";
import fieldStyles from "@/shared/ui/location-search-field/location-search-field.module.css";
import styles from "./sea-conditions.module.css";

const labels: Record<SeaConditionKey, string> = {
  minAirTemperatureCelsius: "Воздух не холоднее, °C",
  dryWeather: "Осадки",
  minWaterTemperatureCelsius: "Вода не холоднее, °C",
  minWaveHeightMeters: "Волны от, м",
  maxWaveHeightMeters: "Волны до, м",
  maxWindSpeedMetersPerSecond: "Ветер не сильнее, м/с",
};
export function SeaConditionsFields({
  value,
  onChange,
  enabled,
  onEnabledChange,
  disabled = false,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  value: SeaConditions;
  onChange: (value: SeaConditions) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const selected = seaConditionKeys.filter(
    (key) => value[key] !== undefined,
  ).length;
  function update(key: Exclude<SeaConditionKey, "dryWeather">, raw: string) {
    const next = {
      ...pickSeaConditions(value),
      [key]: raw === "" ? undefined : Number(raw),
    };
    if (
      next.minWaveHeightMeters !== undefined &&
      next.maxWaveHeightMeters !== undefined &&
      next.minWaveHeightMeters > next.maxWaveHeightMeters
    ) {
      if (key === "minWaveHeightMeters")
        next.maxWaveHeightMeters = next.minWaveHeightMeters;
      else next.minWaveHeightMeters = next.maxWaveHeightMeters;
    }
    onChange(pickSeaConditions(next));
  }
  return (
    <AnimatedDetails
      className={styles.details}
      fadeContent={false}
      initialOpen={enabled}
      onOpenChange={onEnabledChange}
      disabled={disabled}
      summary={
        <>
          <span className={styles.heading}>
            <strong>Свои условия</strong>
            <small>Температура воздуха и воды, волны, ветер и осадки</small>
          </span>
          <SeaConditionsIcon expanded={enabled} />
        </>
      }
    >
      <fieldset
        className={styles.controls}
        disabled={disabled || !enabled}
        aria-label="Свои условия моря"
      >
        <p className={styles.note}>
          Заполните только те параметры, которые хотите учитывать при поиске.
          Остальные оставьте пустыми. Чтобы вернуться к подбору по приоритету,
          закройте этот блок.
        </p>
        <div className={styles.grid}>
          {(
            [
              "minAirTemperatureCelsius",
              "minWaterTemperatureCelsius",
              "maxWindSpeedMetersPerSecond",
              "dryWeather",
              "minWaveHeightMeters",
              "maxWaveHeightMeters",
            ] as const
          ).map((key) =>
            key === "dryWeather" ? (
              <label
                key={key}
                className={`${fieldStyles.field} ${styles.parameter}`}
              >
                <span className={fieldStyles.label}>{labels[key]}</span>
                <span className={styles.dryOption}>
                  <input
                    type="checkbox"
                    name={key}
                    value="true"
                    checked={value.dryWeather === true}
                    onChange={(event) =>
                      onChange(
                        pickSeaConditions({
                          ...value,
                          dryWeather: event.target.checked ? true : undefined,
                        }),
                      )
                    }
                    aria-label="Без осадков"
                    aria-describedby={id + key + "-range"}
                  />
                  <span>Без осадков</span>
                </span>
                <small id={id + key + "-range"} className={styles.range}>
                  0 мм/ч, вероятность до{" "}
                  {dryWeatherCriteria.maxPrecipitationProbabilityPercent}%
                </small>
              </label>
            ) : (
              <label
                key={key}
                className={`${fieldStyles.field} ${styles.parameter}`}
                htmlFor={id + key}
              >
                <span id={id + key + "-label"} className={fieldStyles.label}>
                  {labels[key]}
                </span>
                <span className={fieldStyles.control}>
                  <input
                    id={id + key}
                    type="number"
                    inputMode={
                      key === "minAirTemperatureCelsius"
                        ? "text"
                        : seaConditionLimits[key].step < 1
                          ? "decimal"
                          : "numeric"
                    }
                    name={key}
                    min={seaConditionLimits[key].min}
                    max={seaConditionLimits[key].max}
                    step={seaConditionLimits[key].step}
                    value={value[key] ?? ""}
                    data-selected={value[key] !== undefined}
                    placeholder="Не задано"
                    onChange={(event) => update(key, event.target.value)}
                    aria-labelledby={id + key + "-label"}
                    aria-describedby={id + key + "-range"}
                  />
                </span>
                <small id={id + key + "-range"} className={styles.range}>
                  {seaConditionLimits[key].min.toLocaleString("ru")}–
                  {seaConditionLimits[key].max.toLocaleString("ru")}{" "}
                  {key === "minWaterTemperatureCelsius" ||
                  key === "minAirTemperatureCelsius"
                    ? "°C"
                    : key === "maxWindSpeedMetersPerSecond"
                      ? "м/с"
                      : "м"}
                </small>
              </label>
            ),
          )}
        </div>
        <p className={styles.note}>
          У берега высота волн может отличаться от прогноза. При опасном
          волнении покажем предупреждение.
        </p>
        <button
          className={styles.reset}
          type="button"
          disabled={selected === 0}
          onClick={() => onChange({})}
        >
          Сбросить параметры
        </button>
      </fieldset>
    </AnimatedDetails>
  );
}
