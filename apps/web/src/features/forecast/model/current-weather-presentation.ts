import type { CurrentWeather, ForecastHour } from "@kuda-krym/contracts";

export function selectCurrentForecastHour(hours: ForecastHour[], now = new Date()) {
  const hourStart = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  return hours.find(hour => Date.parse(hour.time + "Z") === hourStart) ?? hours[0]!;
}

type Weather = Pick<CurrentWeather, "cloudCoverPercent" | "precipitationMillimeters"> & Partial<Pick<ForecastHour["weather"], "weatherCode" | "rainMillimeters" | "showersMillimeters" | "snowfallCentimeters">>;

export function getCurrentWeatherPresentation(weather: Weather, isNight: boolean) {
  const code = weather.weatherCode;
  if (code === 95 || code === 96 || code === 97 || code === 99) return { variant: "thunder", label: code === 95 || code === 97 ? "Гроза" : "Гроза с градом" };
  if (code === 56 || code === 57) return { variant: "freezing-rain", label: "Замерзающая морось" };
  if (code === 66 || code === 67) return { variant: "freezing-rain", label: "Замерзающий дождь" };
  const hasSnow = (weather.snowfallCentimeters ?? 0) > 0;
  const hasRain = (weather.rainMillimeters ?? 0) + (weather.showersMillimeters ?? 0) > 0;
  // Both phases occur within the same interval; this does not establish snow wetness.
  if (hasSnow && hasRain) return { variant: "sleet", label: "Дождь со снегом" };
  if (hasSnow || [71, 73, 75, 77, 85, 86].includes(code ?? -1)) return { variant: "snow", label: code === 75 || code === 86 ? "Сильный снег" : code === 77 ? "Снежная крупа" : "Снег" };
  if (code === 65 || code === 82) return { variant: "heavy-rain", label: code === 82 ? "Сильный ливень" : "Сильный дождь" };
  if (code === 80 || code === 81) return { variant: "rain", label: "Ливневый дождь" };
  if (code === 61 || code === 63) return { variant: "rain", label: code === 61 ? "Небольшой дождь" : "Дождь" };
  if (code === 51 || code === 53 || code === 55) return { variant: "rain", label: "Морось" };
  // An accumulated amount is not a probability and does not establish rainfall intensity.
  if (hasRain) return { variant: "rain", label: "Дождь" };
  if (weather.precipitationMillimeters > 0) return { variant: "precipitation", label: "Осадки" };
  if (code === 45 || code === 48) return { variant: "fog", label: "Туман" };
  const cloud = code === 0 || code === 1 ? 0 : code === 2 ? 50 : code === 3 ? 100 : weather.cloudCoverPercent;
  if (cloud < 30) return { variant: isNight ? "clear-night" : "clear", label: code === 1 ? "Преимущественно ясно" : "Ясно" };
  if (cloud < 70) return { variant: isNight ? "partly-cloudy-night" : "partly-cloudy", label: "Переменная облачность" };
  return { variant: isNight ? "cloudy-night" : "cloudy", label: "Облачно" };
}
