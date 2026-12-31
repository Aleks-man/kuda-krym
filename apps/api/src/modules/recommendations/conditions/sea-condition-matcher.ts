import { dryWeatherCriteria } from "@kuda-krym/contracts";
import type {
  ForecastHour,
  SeaConditionKey,
  SeaConditions,
} from "@kuda-krym/contracts";

// Check raw hourly measurements, never averages that could hide an excursion.
export function getSeaConditionFailures(
  hour: ForecastHour,
  conditions: SeaConditions,
  precipitationHour?: ForecastHour,
): SeaConditionKey[] {
  const water = hour.marine.seaSurfaceTemperatureCelsius;
  const wave = hour.marine.waveHeightMeters;
  const wind = hour.weather.windSpeedMetersPerSecond;
  const failed: SeaConditionKey[] = [];
  if (
    conditions.minAirTemperatureCelsius !== undefined &&
    (!Number.isFinite(hour.weather.temperatureCelsius) ||
      hour.weather.temperatureCelsius < conditions.minAirTemperatureCelsius)
  )
    failed.push("minAirTemperatureCelsius");
  // Hourly precipitation describes the preceding hour, so a visit hour uses
  // the following timestamp. Missing interval data cannot confirm dry weather.
  if (conditions.dryWeather) {
    const weather = precipitationHour?.weather;
    if (
      !weather ||
      weather.precipitationMillimeters !== 0 ||
      !Number.isFinite(weather.precipitationProbabilityPercent) ||
      weather.precipitationProbabilityPercent >
        dryWeatherCriteria.maxPrecipitationProbabilityPercent ||
      weather.precipitationProbabilityPercent < 0 ||
      (weather.weatherCode != null && weather.weatherCode >= 51) ||
      [
        weather.rainMillimeters,
        weather.showersMillimeters,
        weather.snowfallCentimeters,
      ].some(
        (amount) => amount != null && (!Number.isFinite(amount) || amount > 0),
      )
    )
      failed.push("dryWeather");
  }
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
