import { describe, expect, it } from "vitest";
import type { ForecastHour } from "@kuda-krym/contracts";
import { getForecastWeatherPresentation } from "./forecast-weather-presentation";
import { getCurrentWeatherPresentation } from "./current-weather-presentation";

function hour(weather: Partial<ForecastHour["weather"]> = {}): ForecastHour {
  return { time: "2026-12-20T12:00", weather: {
    temperatureCelsius: -3, cloudCoverPercent: 100, precipitationMillimeters: 1,
    precipitationProbabilityPercent: 80, ...weather,
  } } as ForecastHour;
}

describe("precipitation presentation", () => {
  it.each([71, 73, 75, 77, 85, 86])("uses snow code %s even above freezing", weatherCode => {
    const value = hour({ weatherCode, temperatureCelsius: 2, snowfallCentimeters: 0.7, rainMillimeters: 0, showersMillimeters: 0 });
    expect(getForecastWeatherPresentation(value)).toMatchObject({ variant: "snow", precipitation: "1.0 мм осадков", snowfall: "0.7 см снега" });
    expect(getCurrentWeatherPresentation(value.weather, false).variant).toBe("snow");
  });
  it("keeps provider rain below freezing instead of guessing snow from temperature", () => {
    expect(getForecastWeatherPresentation(hour({ weatherCode: 61, rainMillimeters: 1, snowfallCentimeters: 0 })))
      .toMatchObject({ variant: "rain", label: "Небольшой дождь", snowfall: null });
  });
  it.each([56, 57, 66, 67])("keeps freezing code %s separate from snow and mixed precipitation", weatherCode => {
    expect(getForecastWeatherPresentation(hour({ weatherCode, snowfallCentimeters: 0.3, rainMillimeters: 0.5 })).variant).toBe("freezing-rain");
  });
  it.each([{ rainMillimeters: 0.5, showersMillimeters: 0 }, { rainMillimeters: 0, showersMillimeters: 0.5 }])("recognizes liquid precipitation with snow: %j", liquid => {
    const value = hour({ weatherCode: 73, snowfallCentimeters: 0.35, ...liquid });
    expect(getForecastWeatherPresentation(value)).toMatchObject({ variant: "sleet", label: "Дождь со снегом" });
    expect(getCurrentWeatherPresentation(value.weather, false).variant).toBe("sleet");
  });
  it("does not invent rain or snow for old cached forecasts", () => {
    expect(getForecastWeatherPresentation(hour())).toMatchObject({ variant: "precipitation", label: "Осадки", snowfall: null });
  });
  it("does not call precipitation probability a rain forecast", () => {
    expect(getForecastWeatherPresentation(hour({ precipitationMillimeters: 0 }))).toMatchObject({ variant: "precipitation", label: "Возможны осадки", precipitation: null });
  });
  it("does not turn dry freezing conditions into snow", () => {
    expect(getForecastWeatherPresentation(hour({ weatherCode: 3, precipitationMillimeters: 0, precipitationProbabilityPercent: 0 }))).toMatchObject({ variant: "cloudy", precipitation: null, snowfall: null });
  });
  it("preserves small amounts without rounding to zero", () => {
    expect(getForecastWeatherPresentation(hour({ precipitationMillimeters: 0.04, snowfallCentimeters: 0.03 })))
      .toMatchObject({ precipitation: "0.04 мм осадков", snowfall: "0.03 см снега" });
  });
});
