import type { ForecastHour } from "@kuda-krym/contracts";

import { getCurrentWeatherPresentation } from "./current-weather-presentation";
import { isCrimeaDaylight } from "./crimea-daylight";

export const precipitationAmountDescription = "Общее количество осадков в водном эквиваленте; снег отдельно указан в сантиметрах. Это количество за интервал, заканчивающийся в указанное время, а не высота снежного покрова.";

export function formatPrecipitationAmount(value: number): string {
  return value.toFixed(value > 0 && value < 0.1 ? 2 : 1);
}

export function getForecastWeatherPresentation(hour: ForecastHour) {
  const weather = hour.weather;
  const sky = getCurrentWeatherPresentation(weather, !isCrimeaDaylight(hour.time));
  const possiblePrecipitation = weather.weatherCode == null && weather.precipitationMillimeters === 0
    && (weather.snowfallCentimeters ?? 0) === 0
    && (weather.rainMillimeters ?? 0) + (weather.showersMillimeters ?? 0) === 0
    && weather.precipitationProbabilityPercent >= 55;
  const amount = weather.precipitationMillimeters;
  const snowfall = weather.snowfallCentimeters;
  return {
    ...(possiblePrecipitation ? { variant: "precipitation", label: "Возможны осадки" } : sky),
    precipitation: amount > 0 ? formatPrecipitationAmount(amount) + " мм осадков" : null,
    snowfall: snowfall != null && snowfall > 0 ? formatPrecipitationAmount(snowfall) + " см снега" : null,
  };
}
