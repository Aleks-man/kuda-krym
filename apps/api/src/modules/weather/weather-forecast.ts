import type { DailyTemperature, CurrentWeather, ForecastSourceFreshness } from "@kuda-krym/contracts";

import type { ForecastDays } from "../../shared/forecast/forecast-days.js";

export type ForecastLocation = Readonly<{
  latitude: number;
  longitude: number;
}>;

export type WeatherForecastRequest = Readonly<{
  signal?: AbortSignal;
  location: ForecastLocation;
  days: ForecastDays;
}>;

export type HourlyWeather = Readonly<{
  time: string;
  temperatureCelsius: number;
  /** Optional for forecasts cached before apparent temperature was requested. */
  apparentTemperatureCelsius?: number | null;
  relativeHumidityPercent?: number | null;
  surfacePressureHpa?: number | null;
  visibilityMeters?: number | null;
  uvIndex?: number | null;
  precipitationProbabilityPercent: number;
  precipitationMillimeters: number;
  /** Optional for existing cached forecasts; millimeters are water equivalent. */
  weatherCode?: number | null;
  rainMillimeters?: number | null;
  showersMillimeters?: number | null;
  snowfallCentimeters?: number | null;
  windSpeedMetersPerSecond: number;
  windDirectionDegrees: number;
  windGustMetersPerSecond: number;
  cloudCoverPercent: number;
}>;

export type DailySunTimes = Readonly<{
  date: string;
  sunrise: string;
  sunset: string;
}>;

export type WeatherForecast = Readonly<{
  location: ForecastLocation;
  timezone: "UTC";
  generatedAt: string;
  dailyTemperatures?: DailyTemperature[];
  sunTimes?: DailySunTimes[];
  current?: CurrentWeather | null;
  hourly: HourlyWeather[];
  freshness?: ForecastSourceFreshness;
}>;

export interface WeatherForecastProvider {
  getForecast(request: WeatherForecastRequest): Promise<WeatherForecast>;
}
