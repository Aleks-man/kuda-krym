import { createServer } from "node:http";

const port = Number(process.env.PORT ?? 4200);
const forecastPaths = new Set(["/v1/ecmwf", "/v1/dwd-icon", "/v1/gfs"]);

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);

  if (url.pathname === "/health") return sendJson(response, { status: "ok" });
  if (url.pathname === "/v1/forecast") {
    return sendJson(response, createWeatherResponse(url));
  }
  if (url.pathname === "/v1/marine") {
    if (process.env.E2E_MARINE_UNAVAILABLE === "1") return sendJson(response, { error: "Marine temporarily unavailable" }, 503);
    return sendJson(response, createMarineResponse(url));
  }
  if (forecastPaths.has(url.pathname)) {
    return sendJson(response, createModelResponse(url));
  }

  sendJson(response, { error: "Not found" }, 404);
});

server.listen(port, "127.0.0.1");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}

const winterPrecipitation = [
  { code: 73, temperature: -3, amount: 2, rain: 0, snow: 1.4 },
  { code: 73, temperature: 2, amount: 1, rain: 0, snow: 0.7 },
  { code: 73, temperature: 1, amount: 1.5, rain: 0.5, snow: 0.7 },
  { code: 66, temperature: -2, amount: 1, rain: 1, snow: 0 },
  { code: 61, temperature: -3, amount: 0.2, rain: 0.2, snow: 0 },
  { code: null, temperature: -4, amount: 0.1, rain: null, snow: null },
];

function createWeatherResponse(url) {
  if (url.searchParams.get("timezone") === "Europe/Moscow") {
    const time = createDailyTimes(url);
    return { timezone: "Europe/Moscow", daily: { time, temperature_2m_min: values(time, -4.4), temperature_2m_max: values(time, 19.2) } };
  }
  const time = createHourlyTimes(url);
  const dailyTime = createDailyTimes(url);
  // Tomorrow onward uses two-hour display intervals; cover both possible parities.
  const precipitation = time.map((_, index) => index >= 24 && index < 36
    ? winterPrecipitation[Math.floor((index - 24) / 2)]
    : undefined);
  return {
    ...coordinates(url),
    timezone: "GMT",
    ...(url.searchParams.has("current") && process.env.E2E_CURRENT_UNAVAILABLE !== "1" ? { current: {
      time: new Date(Math.floor(Date.now() / 900_000) * 900_000).toISOString().slice(0, 16),
      interval: 900, temperature_2m: 21, apparent_temperature: 19.2,
      relative_humidity_2m: 65, surface_pressure: 1013.25, visibility: 24000, uv_index: 4.2,
      precipitation: 2.3, rain: 2.3, showers: 0, snowfall: 0, wind_speed_10m: 3.2, wind_direction_10m: 225, wind_gusts_10m: 5.1,
      cloud_cover: 90, weather_code: 82, is_day: 1,
    } } : {}),
    daily: {
      time: dailyTime,
      sunrise: dailyTime.map((date) => `${date}T03:00`),
      sunset: dailyTime.map((date) => `${date}T16:00`),
    },
    hourly: {
      time,
      temperature_2m: precipitation.map(value => value?.temperature ?? 26),
      ...(url.searchParams.get("hourly")?.split(",").includes("surface_pressure") ? { surface_pressure: values(time, 1013.25) } : {}),
      ...(url.searchParams.get("hourly")?.split(",").includes("visibility") ? { visibility: values(time, 24000) } : {}),
      ...(url.searchParams.get("hourly")?.split(",").includes("uv_index")
        ? { uv_index: time.map((_, index) => index === 3 ? 6 : index === 4 ? 8 : index === 5 ? 11 : 4.2) }
        : {}),
      ...(url.searchParams.get("hourly")?.split(",").includes("relative_humidity_2m")
        ? { relative_humidity_2m: values(time, 65) }
        : {}),
      ...(url.searchParams.get("hourly")?.split(",").includes("apparent_temperature")
        ? { apparent_temperature: values(time, 29.2) }
        : {}),
      precipitation_probability: values(time, 8),
      precipitation: precipitation.map(value => value?.amount ?? 0),
      weather_code: precipitation.map(value => value ? value.code : 2),
      rain: precipitation.map(value => value ? value.rain : 0),
      showers: values(time, 0),
      snowfall: precipitation.map(value => value ? value.snow : 0),
      wind_speed_10m: values(time, 3.2),
      wind_direction_10m: values(time, 225),
      wind_gusts_10m: values(time, 5.1),
      cloud_cover: values(time, 18),
    },
  };
}

function createMarineResponse(url) {
  const time = createHourlyTimes(url);
  const dailyTime = createDailyTimes(url);
  return {
    ...coordinates(url),
    timezone: "GMT",
    hourly: {
      time,
      sea_surface_temperature: values(time, 24.5),
      wave_height: values(time, process.env.E2E_STRONG_WAVES === "1" ? 5 : 0.3),
      wave_direction: values(time, 210),
      wave_period: values(time, 4.2),
    },
  };
}

function createModelResponse(url) {
  const weather = createWeatherResponse(url);
  const { precipitation_probability: _probability, ...hourly } = weather.hourly;
  return { ...weather, hourly };
}

function createHourlyTimes(url) {
  const firstHour = new Date();
  firstHour.setUTCMinutes(0, 0, 0);
  return Array.from({ length: Number(url.searchParams.get("forecast_days") ?? 7) * 24 }, (_, index) =>
    new Date(firstHour.getTime() + index * 3_600_000)
      .toISOString()
      .slice(0, 16),
  );
}

function createDailyTimes(url) {
  const dayCount = Number(url.searchParams.get("forecast_days") ?? 7);
  const firstDay = new Date(Date.now() + (url.searchParams.get("timezone") === "Europe/Moscow" ? 3 * 3_600_000 : 0));
  firstDay.setUTCHours(0, 0, 0, 0);
  return Array.from({ length: dayCount }, (_, index) =>
    new Date(firstDay.getTime() + index * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );
}

function coordinates(url) {
  return {
    latitude: Number(url.searchParams.get("latitude")),
    longitude: Number(url.searchParams.get("longitude")),
  };
}

function values(time, value) {
  return time.map(() => value);
}

function sendJson(response, body, status = 200) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}
