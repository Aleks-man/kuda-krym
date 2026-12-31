import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createCoastalForecastRouter } from "../../src/modules/coastal-forecast/coastal-forecast.router.js";
function app(getForecast = vi.fn().mockResolvedValue(null)) {
  const server = express();
  server.use(createCoastalForecastRouter({ getForecast }));
  server.use(
    (
      error: { status?: number; code?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => res.status(error.status ?? 500).json({ code: error.code }),
  );
  return { server, getForecast };
}
describe("best days endpoint", () => {
  it("loads a single seven-day forecast for the chosen place", async () => {
    const { server, getForecast } = app();
    const result = await request(server).get(
      "/yalta/best-days?priority=comfort&time=morning",
    );
    expect(result.status).toBe(404);
    expect(getForecast).toHaveBeenCalledExactlyOnceWith("yalta", 7);
  });
  it.each(["priority=unknown", "time=midnight", "time=morning&time=evening", "minWaterTemperatureCelsius=40", "minWaveHeightMeters=0.8&maxWaveHeightMeters=0.3", "maxWindSpeedMetersPerSecond=13"])(
    "rejects invalid parameters before requesting forecast: %s",
    async (query) => {
      const { server, getForecast } = app();
      const result = await request(server).get("/yalta/best-days?" + query);
      expect(result.status).toBe(400);
      expect(getForecast).not.toHaveBeenCalled();
    },
  );
  it("returns validated real results and retains source freshness", async () => {
    const source = { status: "FRESH", generatedAt: new Date().toISOString() };
    const getForecast = vi
      .fn()
      .mockResolvedValue({
        location: {
          id: "47f72fb6-dd75-4ca2-9f78-ad1e594dbcb4",
          slug: "yalta",
          name: "Ялта",
          region: "SOUTH_COAST",
          waterBody: "BLACK_SEA",
          weatherCoordinates: { latitude: 44, longitude: 34 },
          marineCoordinates: { latitude: 44, longitude: 34 },
          coverImage: null,
        },
        timezone: "UTC",
        generatedAt: source.generatedAt,
        freshness: {
          status: "FRESH",
          sources: { weather: source, marine: null, weatherModels: null },
        },
        sunTimes: [],
        hourly: [],
      });
    const { server } = app(getForecast);
    const result = await request(server).get("/yalta/best-days");
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual([]);
    expect(result.body.freshness.sources.marine).toBeNull();
    expect(result.body.query).toEqual({
      priority: "calm_sea",
      time: "all_day",
    });
  });
});
