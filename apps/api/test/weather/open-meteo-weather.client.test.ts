import { describe, expect, it, vi } from "vitest";

import { OpenMeteoWeatherClient } from "../../src/modules/weather/open-meteo/open-meteo-weather.client.js";

const validResponse = {
  latitude: 44.65,
  longitude: 33.53,
  timezone: "GMT",
  daily: {
    time: ["2026-08-20", "2026-08-21"],
    sunrise: ["2026-08-20T02:45", "2026-08-21T02:46"],
    sunset: ["2026-08-20T16:42", "2026-08-21T16:40"],
  },
  current: {
    time: "2026-08-20T10:15", interval: 900, temperature_2m: 21,
    apparent_temperature: 19.2, relative_humidity_2m: 65, surface_pressure: 1013.25,
    visibility: 24000, uv_index: 4.2, precipitation: 2.3, wind_speed_10m: 3.2,
    wind_direction_10m: 225, wind_gusts_10m: 5.1, cloud_cover: 90, weather_code: 82, is_day: 1,
  },
  hourly: {
    time: ["2026-08-20T10:00", "2026-08-20T11:00"],
    temperature_2m: [27.1, 27.8],
    apparent_temperature: [29.3, 30.1],
    relative_humidity_2m: [65, 70],
    uv_index: [4.2, 5.1],
    surface_pressure: [1013.25, 1000],
    visibility: [24000, 500],
    precipitation_probability: [5, 10],
    precipitation: [0, 0.1],
    wind_speed_10m: [3.2, 3.8],
    wind_direction_10m: [240, 245],
    wind_gusts_10m: [5.1, 5.8],
    cloud_cover: [12, 18],
  },
};

describe("OpenMeteoWeatherClient", () => {
  it.each([
    { weather_code: [73, 66], rain: [0, 0.5], showers: [0, 0], snowfall: [0.7, 0] },
    { weather_code: [73, 61], rain: [0.5, 0], showers: [0, 0.5], snowfall: [0.35, 0.35] },
  ])("requests and maps precipitation types without converting centimeters to millimeters: %j", async fields => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({
      ...validResponse,
      hourly: { ...validResponse.hourly, ...fields },
      current: { ...validResponse.current, weather_code: 73, rain: 0.5, showers: 0, snowfall: 0.35 },
    }))));
    const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    });
    const url = fetchMock.mock.calls[0]![0] as URL;
    for (const interval of ["current", "hourly"]) {
      expect(url.searchParams.get(interval)?.split(",")).toEqual(expect.arrayContaining(["weather_code", "rain", "showers", "snowfall"]));
    }
    expect(forecast.hourly[0]).toMatchObject({ weatherCode: fields.weather_code[0], rainMillimeters: fields.rain[0], showersMillimeters: fields.showers[0], snowfallCentimeters: fields.snowfall[0] });
    expect(forecast.current).toMatchObject({ weatherCode: 73, rainMillimeters: 0.5, showersMillimeters: 0, snowfallCentimeters: 0.35 });
  });

  it.each(["weather_code", "rain", "showers", "snowfall"] as const)("keeps missing %s unknown and rejects malformed hourly arrays", async field => {
    for (const value of [undefined, [null, null], [0, 0]]) {
      const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, [field]: value } }))));
      const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({ location: { latitude: 44.65, longitude: 33.53 }, days: 2 });
      const key = { weather_code: "weatherCode", rain: "rainMillimeters", showers: "showersMillimeters", snowfall: "snowfallCentimeters" }[field] as "weatherCode" | "rainMillimeters" | "showersMillimeters" | "snowfallCentimeters";
      expect(forecast.hourly.map(hour => hour[key])).toEqual(value ?? [null, null]);
    }
    for (const value of [[1], [-1, 0], ["1", 0], ...(field === "weather_code" ? [[100, 0], [1.5, 0]] : [])]) {
      const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, [field]: value } }))));
      await expect(new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({ location: { latitude: 44.65, longitude: 33.53 }, days: 2 })).rejects.toThrow();
    }
  });

  it("requests and maps an hourly forecast", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify(validResponse), {
        status: 200,
        headers: { "content-type": "application/json" },
      })));
    const client = new OpenMeteoWeatherClient({
      fetch: fetchMock,
      now: () => new Date("2026-08-20T08:00:00.000Z"),
    });

    const forecast = await client.getForecast({
      location: { latitude: 44.65, longitude: 33.53 },
      days: 2,
    });

    const requestedUrl = fetchMock.mock.calls[0]?.[0] as URL;
    expect(requestedUrl.searchParams.get("forecast_days")).toBe("2");
    expect(requestedUrl.searchParams.get("wind_speed_unit")).toBe("ms");
    expect(requestedUrl.searchParams.get("daily")).toBe("sunrise,sunset");
    expect(requestedUrl.searchParams.get("hourly")?.split(",")).toContain("apparent_temperature");
    expect(requestedUrl.searchParams.get("hourly")?.split(",")).toContain("relative_humidity_2m");
    expect(requestedUrl.searchParams.get("hourly")?.split(",")).toContain("uv_index");
    expect(requestedUrl.searchParams.get("hourly")?.split(",")).toEqual(expect.arrayContaining(["surface_pressure", "visibility"]));
    expect(requestedUrl.searchParams.get("current")?.split(",")).toEqual(expect.arrayContaining(["weather_code", "precipitation", "is_day"]));
    expect(forecast.current).toMatchObject({
      time: "2026-08-20T10:15", intervalSeconds: 900, temperatureCelsius: 21,
      precipitationMillimeters: 2.3, weatherCode: 82, isDay: true,
    });
    expect(forecast.generatedAt).toBe("2026-08-20T08:00:00.000Z");
    expect(forecast.hourly[0]).toMatchObject({
      temperatureCelsius: 27.1,
      apparentTemperatureCelsius: 29.3,
      relativeHumidityPercent: 65,
      uvIndex: 4.2,
      surfacePressureHpa: 1013.25,
      visibilityMeters: 24000,
      windSpeedMetersPerSecond: 3.2,
      windGustMetersPerSecond: 5.1,
      cloudCoverPercent: 12,
    });
    expect(forecast.sunTimes?.[0]).toEqual({
      date: "2026-08-20",
      sunrise: "2026-08-20T02:45",
      sunset: "2026-08-20T16:42",
    });
  });

  it.each([
    { values: undefined, expected: [null, null] },
    { values: [null, null], expected: [null, null] },
    { values: [-7.2, 0], expected: [-7.2, 0] },
  ])("maps apparent temperature without inventing missing values: $values", async ({ values, expected }) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, apparent_temperature: values } }))));
    const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    });
    expect(forecast.hourly.map(hour => hour.apparentTemperatureCelsius)).toEqual(expected);
  });

  it("rejects inconsistent apparent temperature arrays", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, apparent_temperature: [29.3] } }))));
    await expect(new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    })).rejects.toThrow("inconsistent hourly field: apparent_temperature");
  });

  it.each([
    { values: undefined, expected: [null, null] },
    { values: [null, null], expected: [null, null] },
    { values: [0, 100], expected: [0, 100] },
  ])("maps humidity and handles missing values: $values", async ({ values, expected }) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, relative_humidity_2m: values } }))));
    const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    });
    expect(forecast.hourly.map(hour => hour.relativeHumidityPercent)).toEqual(expected);
  });

  it.each([[-1, 65], [101, 65], [65]])("rejects invalid humidity data: %j", async (...values) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, relative_humidity_2m: values } }))));
    await expect(new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    })).rejects.toThrow();
  });

  it.each([
    { values: undefined, expected: [null, null] },
    { values: [null, null], expected: [null, null] },
    { values: [0, 15.5], expected: [0, 15.5] },
  ])("maps UV index without replacing missing values with zero: $values", async ({ values, expected }) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, uv_index: values } }))));
    const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    });
    expect(forecast.hourly.map(hour => hour.uvIndex)).toEqual(expected);
  });

  it.each([
    { values: [-1, 4] },
    { values: ["4", 5] },
    { values: [4] },
  ])("rejects invalid UV data: $values", async ({ values }) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, hourly: { ...validResponse.hourly, uv_index: values } }))));
    await expect(new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    })).rejects.toThrow();
  });

  it.each(["surface_pressure", "visibility"] as const)("handles missing and rejects malformed %s arrays", async (field) => {
    const resultField = field === "surface_pressure" ? "surfacePressureHpa" : "visibilityMeters";
    for (const values of [undefined, [null, null]]) {
      const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({
        ...validResponse, hourly: { ...validResponse.hourly, [field]: values },
      }))));
      const forecast = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
        location: { latitude: 44.65, longitude: 33.53 }, days: 2,
      });
      expect(forecast.hourly.map(hour => hour[resultField])).toEqual([null, null]);
    }
    for (const values of [[-1, 1], ["1000", 1], [1000]]) {
      const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({
        ...validResponse, hourly: { ...validResponse.hourly, [field]: values },
      }))));
      await expect(new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
        location: { latitude: 44.65, longitude: 33.53 }, days: 2,
      })).rejects.toThrow();
    }
  });

  it.each([undefined, null, { ...validResponse.current, temperature_2m: null }, { ...validResponse.current, interval: -1 }])("preserves hourly data when current data is absent or invalid: %j", async (current) => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(JSON.stringify({ ...validResponse, current }))));
    const result = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast({
      location: { latitude: 44.65, longitude: 33.53 }, days: 2,
    });
    expect(result.current).toBeNull();
    expect(result.hourly).toHaveLength(2);
  });

  it("rejects inconsistent hourly arrays", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(
        JSON.stringify({
          ...validResponse,
          hourly: { ...validResponse.hourly, cloud_cover: [12] },
        }),
        { status: 200 },
      )));
    const client = new OpenMeteoWeatherClient({ fetch: fetchMock });

    await expect(
      client.getForecast({
        location: { latitude: 44.65, longitude: 33.53 },
        days: 1,
      }),
    ).rejects.toThrow("inconsistent hourly field: cloud_cover");
  });

  it("rejects inconsistent daily sun times", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => (new Response(
        JSON.stringify({
          ...validResponse,
          daily: { ...validResponse.daily, sunset: ["2026-08-20T16:42"] },
        }),
        { status: 200 },
      )));
    const client = new OpenMeteoWeatherClient({ fetch: fetchMock });

    await expect(
      client.getForecast({
        location: { latitude: 44.65, longitude: 33.53 },
        days: 2,
      }),
    ).rejects.toThrow("inconsistent daily sun times");
  });

  it("reports an upstream HTTP error", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => (new Response(null, { status: 503 })));
    const client = new OpenMeteoWeatherClient({ fetch: fetchMock });

    await expect(
      client.getForecast({
        location: { latitude: 44.65, longitude: 33.53 },
        days: 1,
      }),
    ).rejects.toThrow("Open-Meteo returned status 503");
  });
});


describe("daily temperatures alongside UTC weather", () => {
  const request = { location: { latitude: 44.65, longitude: 33.53 }, days: 2 } as const;
  const dailyPayload = { timezone: "Europe/Moscow", daily: {
    time: ["2026-08-20", "2026-08-21"], temperature_2m_min: [-4.4, 8], temperature_2m_max: [19.2, 24],
  } };
  it("requests local calendar days in Celsius without changing UTC hourly weather", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async input => {
      const url = input as URL;
      return Response.json(url.searchParams.get("timezone") === "Europe/Moscow" ? dailyPayload : validResponse);
    });
    const result = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast(request);
    expect(result.dailyTemperatures).toEqual([
      { date: "2026-08-20", minimumCelsius: -4.4, maximumCelsius: 19.2 },
      { date: "2026-08-21", minimumCelsius: 8, maximumCelsius: 24 },
    ]);
    expect(result.hourly[0]?.time).toBe("2026-08-20T10:00");
    const url = fetchMock.mock.calls[1]![0] as URL;
    expect(url.searchParams.get("daily")).toBe("temperature_2m_min,temperature_2m_max");
    expect(url.searchParams.get("temperature_unit")).toBe("celsius");
    expect(url.searchParams.get("forecast_days")).toBe("2");
  });
  it.each(["http", "network", "length", "timezone", "null", "inverted"])("keeps the forecast available on daily data failure: %s", async failure => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async input => {
      if ((input as URL).searchParams.get("timezone") !== "Europe/Moscow") return Response.json(validResponse);
      if (failure === "network") throw new Error("offline");
      if (failure === "http") return new Response(null, { status: 503 });
      const payload = structuredClone(dailyPayload);
      if (failure === "length") payload.daily.temperature_2m_min = [];
      if (failure === "timezone") payload.timezone = "GMT";
      if (failure === "null") return Response.json({ ...payload, daily: { ...payload.daily, temperature_2m_min: [null, null] } });
      if (failure === "inverted") payload.daily.temperature_2m_min = [100, 100];
      return Response.json(payload);
    });
    const result = await new OpenMeteoWeatherClient({ fetch: fetchMock }).getForecast(request);
    expect(result.dailyTemperatures).toEqual([]);
    expect(result.hourly).toHaveLength(2);
    expect(result.current?.temperatureCelsius).toBe(21);
  });
});
