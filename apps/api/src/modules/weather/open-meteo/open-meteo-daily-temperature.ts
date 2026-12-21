import { z } from "zod";
import { dailyTemperatureSchema, type DailyTemperature } from "@kuda-krym/contracts";
import type { WeatherForecastRequest } from "../weather-forecast.js";

const responseSchema = z.object({
  timezone: z.literal("Europe/Moscow"),
  daily: z.object({
    time: z.array(z.iso.date()),
    temperature_2m_min: z.array(z.number().nullable()),
    temperature_2m_max: z.array(z.number().nullable()),
  }).refine(daily => daily.time.length === daily.temperature_2m_min.length
    && daily.time.length === daily.temperature_2m_max.length),
});

export async function fetchDailyTemperatures(
  fetch: typeof globalThis.fetch,
  baseUrl: string,
  request: WeatherForecastRequest,
): Promise<DailyTemperature[]> {
  const url = new URL(baseUrl);
  url.searchParams.set("latitude", request.location.latitude.toString());
  url.searchParams.set("longitude", request.location.longitude.toString());
  url.searchParams.set("daily", "temperature_2m_min,temperature_2m_max");
  url.searchParams.set("timezone", "Europe/Moscow");
  url.searchParams.set("temperature_unit", "celsius");
  url.searchParams.set("forecast_days", request.days.toString());
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    ...(request.signal ? { signal: request.signal } : {}),
  });
  if (!response.ok) throw new Error("Open-Meteo daily temperatures returned status " + response.status);
  const { daily } = responseSchema.parse(await response.json());
  return daily.time.flatMap((date, index) => {
    const parsed = dailyTemperatureSchema.safeParse({
      date,
      minimumCelsius: daily.temperature_2m_min[index],
      maximumCelsius: daily.temperature_2m_max[index],
    });
    return parsed.success ? [parsed.data] : [];
  });
}
