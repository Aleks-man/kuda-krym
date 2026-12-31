import { describe, expect, it } from "vitest";

import {
  UnsupportedRecommendationDateError,
  UnsupportedRecommendationOriginError,
} from "../../src/modules/recommendations/context/recommendation-context.error.js";
import { normalizeRecommendationRequest } from "../../src/modules/recommendations/context/normalize-recommendation-request.js";

const now = new Date("2026-08-20T08:00:00.000Z");

describe("normalizeRecommendationRequest", () => {
  it("normalizes today's request into a UTC calculation context", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "simferopol",
        date: "2026-08-20",
        time: "day",
        priority: "calm_sea",
        maxTravelMinutes: 120,
      },
      now,
    );

    expect(context).toEqual({
      origin: {
        code: "simferopol",
        name: "Симферополь",
        latitude: 44.952117,
        longitude: 34.102417,
      },
      date: "2026-08-20",
      forecastDays: 1,
      visitWindow: {
        startsAt: "2026-08-20T09:00:00.000Z",
        endsAt: "2026-08-20T14:00:00.000Z",
      },
      priority: "CALM_SEA",
      maxTravelMinutes: 120,
    });
  });

  it("uses two forecast days for tomorrow", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "yalta",
        date: "2026-08-21",
        time: "morning",
        priority: "comfort",
        maxTravelMinutes: 90,
      },
      now,
    );

    expect(context.forecastDays).toBe(2);
    expect(context.visitWindow).toEqual({
      startsAt: "2026-08-21T05:00:00.000Z",
      endsAt: "2026-08-21T10:00:00.000Z",
    });
    expect(context.priority).toBe("COMFORT");
  });

  it("supports a full-day visit window", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "sevastopol",
        date: "2026-08-20",
        time: "all_day",
        priority: "comfort",
        maxTravelMinutes: 60,
      },
      now,
    );

    expect(context.visitWindow).toEqual({
      startsAt: "2026-08-20T05:00:00.000Z",
      endsAt: "2026-08-20T17:00:00.000Z",
    });
  });

  it("resolves an expanded departure location", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "dzhankoy",
        date: "2026-08-20",
        time: "day",
        priority: "comfort",
        maxTravelMinutes: 180,
      },
      now,
    );

    expect(context.origin).toEqual({
      code: "dzhankoy",
      name: "Джанкой",
      latitude: 45.7131,
      longitude: 34.3927,
    });
  });

  it("normalizes a searched departure location", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: {
          id: "osm:N:100",
          name: "Николаевка",
          context: "Симферопольский район · Крым",
          latitude: 44.966,
          longitude: 33.614,
        },
        date: "2026-08-20",
        time: "day",
        priority: "comfort",
        maxTravelMinutes: 120,
      },
      now,
    );

    expect(context.origin).toEqual({
      code: "osm:N:100",
      name: "Николаевка",
      latitude: 44.966,
      longitude: 33.614,
    });
  });

  it("rejects searched coordinates outside Crimea", () => {
    expect(() =>
      normalizeRecommendationRequest(
        {
          origin: {
            id: "osm:N:outside",
            name: "Другой регион",
            context: "",
            latitude: 50,
            longitude: 40,
          },
          date: "2026-08-20",
          time: "day",
          priority: "comfort",
          maxTravelMinutes: 120,
        },
        now,
      ),
    ).toThrow(UnsupportedRecommendationOriginError);
  });

  it("uses three forecast days for the day after tomorrow", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "feodosia",
        date: "2026-08-22",
        time: "day",
        priority: "warm_water",
        maxTravelMinutes: 120,
      },
      now,
    );

    expect(context.forecastDays).toBe(3);
    expect(context.visitWindow).toEqual({
      startsAt: "2026-08-22T09:00:00.000Z",
      endsAt: "2026-08-22T14:00:00.000Z",
    });
  });

  it("uses the Crimea calendar date around UTC midnight", () => {
    const context = normalizeRecommendationRequest(
      {
        origin: "kerch",
        date: "2026-08-21",
        time: "evening",
        priority: "warm_water",
        maxTravelMinutes: 180,
      },
      new Date("2026-08-20T22:30:00.000Z"),
    );

    expect(context.forecastDays).toBe(2);
  });

  it.each(["2026-08-19", "2026-08-27"])("rejects %s outside the seven-day forecast window", (date) => {
    expect(() =>
      normalizeRecommendationRequest(
        {
          origin: "sevastopol",
          date,
          time: "day",
          priority: "calm_sea",
          maxTravelMinutes: 60,
        },
        now,
      ),
    ).toThrow(UnsupportedRecommendationDateError);
  });
});

describe("weekly recommendation dates", () => {
  it.each([3, 4, 5, 6])("requests enough data for day offset %i", (offset) => {
    const date = new Date(Date.UTC(2026, 7, 20 + offset)).toISOString().slice(0, 10);
    const context = normalizeRecommendationRequest({ origin: "yalta", date, time: "day", priority: "comfort", maxTravelMinutes: 90 }, now);
    expect(context.forecastDays).toBe(offset + 1);
    expect(context.visitWindow.startsAt).toBe(date + "T09:00:00.000Z");
  });
  it("accepts the seventh Crimea day across a month boundary before UTC midnight", () => {
    const context = normalizeRecommendationRequest({ origin: "yalta", date: "2026-09-07", time: "day", priority: "comfort", maxTravelMinutes: 90 }, new Date("2026-08-31T22:00:00Z"));
    expect(context.forecastDays).toBe(8);
  });
});

it("ignores old priorities for custom conditions while preserving the selected date and time", () => {
  const contexts = (["calm_sea", "warm_water", "comfort"] as const).map(priority => normalizeRecommendationRequest({origin:"yalta",date:"2026-08-21",time:"morning",priority,maxTravelMinutes:90,minWaveHeightMeters:4,maxWaveHeightMeters:5},now));
  expect(contexts[0]!.priority).toBe("CUSTOM");
  expect(contexts[1]).toEqual(contexts[0]); expect(contexts[2]).toEqual(contexts[0]);
  expect(contexts[0]!.visitWindow.startsAt).toBe("2026-08-21T05:00:00.000Z");
});

it("activates custom matching for a zero air threshold without a dry-weather flag", () => {
  const context = normalizeRecommendationRequest({ origin: "yalta", date: "2026-08-21", time: "morning", priority: "warm_water", maxTravelMinutes: 90, minAirTemperatureCelsius: 0 }, now);
  expect(context.priority).toBe("CUSTOM");
  expect(context.conditions).toEqual({ minAirTemperatureCelsius: 0 });
});
