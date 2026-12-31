import type {
  ForecastHour,
  SeaConditionKey,
  SeaConditions,
} from "@kuda-krym/contracts";

// Check raw hourly measurements, never averages that could hide an excursion.
export function getSeaConditionFailures(
  hour: ForecastHour,
  conditions: SeaConditions,
): SeaConditionKey[] {
  const water = hour.marine.seaSurfaceTemperatureCelsius;
  const wave = hour.marine.waveHeightMeters;
  const wind = hour.weather.windSpeedMetersPerSecond;
  const failed: SeaConditionKey[] = [];
  if (
    conditions.minWaterTemperatureCelsius !== undefined &&
    (water === null ||
      !Number.isFinite(water) ||
      water < conditions.minWaterTemperatureCelsius)
  )
    failed.push("minWaterTemperatureCelsius");
  if (
    conditions.minWaveHeightMeters !== undefined &&
    (wave === null ||
      !Number.isFinite(wave) ||
      wave < conditions.minWaveHeightMeters)
  )
    failed.push("minWaveHeightMeters");
  if (
    conditions.maxWaveHeightMeters !== undefined &&
    (wave === null ||
      !Number.isFinite(wave) ||
      wave > conditions.maxWaveHeightMeters)
  )
    failed.push("maxWaveHeightMeters");
  if (
    conditions.maxWindSpeedMetersPerSecond !== undefined &&
    (!Number.isFinite(wind) || wind > conditions.maxWindSpeedMetersPerSecond)
  )
    failed.push("maxWindSpeedMetersPerSecond");
  return failed;
}
