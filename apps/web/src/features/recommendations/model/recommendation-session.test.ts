import type { RecommendationResponse } from "@kuda-krym/contracts";
import { describe, expect, it } from "vitest";
import {
  parseRecommendationSession,
  recommendationResultLifetime,
  type RecommendationDraft,
} from "./recommendation-session";
const recommendationResponseFixture = {
  data: [
    {
      position: 1,
      beach: {
        id: "f1f7c831-965f-46bb-9d34-2265ea080c72",
        slug: "yalta-primorsky-beach",
        name: "Приморский пляж Ялты",
        coastalLocation: {
          slug: "yalta",
          name: "Ялта",
          coverImage: {
            url: "/images/places/yalta-beach-2016.webp",
            alt: "Побережье Ялты",
            title: "Побережье Ялты",
            author: "Test author",
            license: "CC BY-SA 4.0",
            licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
            sourceUrl: "https://commons.wikimedia.org/",
          },
        },
        coordinates: { latitude: 44.495, longitude: 34.166 },
        surface: "PEBBLE",
        childSuitability: "UNKNOWN",
      },
      score: 87,
      rawScore: 89,
      confidencePercent: 92,
      hourCount: 5,
      travel: { distanceMeters: 8_400, durationMinutes: 18 },
      components: [
        { name: "SEA", score: 91, coveragePercent: 100, weight: 0.5 },
        { name: "WEATHER", score: 84, coveragePercent: 100, weight: 0.3 },
        { name: "WARM_WATER", score: 88, coveragePercent: 100, weight: 0.2 },
      ],
      conditions: {
        airTemperatureCelsius: 27,
        seaSurfaceTemperatureCelsius: 24,
        waveHeightMeters: 0.3,
        windSpeedMetersPerSecond: 2.8,
        precipitationProbabilityPercent: 5,
      },
    },
  ],
  context: {
    origin: {
      code: "yalta",
      name: "Ялта",
      coordinates: { latitude: 44.495, longitude: 34.166 },
    },
    date: "2026-08-31",
    visitWindow: {
      startsAt: "2026-08-31T05:00:00.000Z",
      endsAt: "2026-08-31T10:00:00.000Z",
    },
    priority: "WARM_WATER",
    maxTravelMinutes: 90,
  },
  meta: {
    candidateCount: 12,
    recommendationCount: 1,
    unavailableCount: 0,
  },
} satisfies RecommendationResponse;

const now = new Date("2026-08-30T09:00:00Z");
const stored: StoredSession = {
  version: 1,
  draft: {
    originQuery: "Ялта",
    origin: {
      id: "popular:yalta",
      label: "Ялта",
      context: "Популярное направление",
      value: "yalta",
    },
    date: "tomorrow",
    time: "morning",
    priority: "warm_water",
    maxTravelMinutes: "90",
  },
  calendarDate: "2026-08-31",
  result: recommendationResponseFixture,
  resultSavedAt: now.getTime(),
};
describe("recommendation session", () => {
  it("restores the draft and valid results", () => {
    const session = parseRecommendationSession(JSON.stringify(stored), now);
    expect(session?.draft).toEqual(stored.draft);
    expect(session?.result).toEqual(recommendationResponseFixture);
  });
  it("preserves the actual trip date across midnight", () => {
    const session = parseRecommendationSession(
      JSON.stringify(stored),
      new Date("2026-08-30T21:05:00Z"),
    );
    expect(session?.draft.date).toBe("today");
    expect(session?.calendarDate).toBe("2026-08-31");
  });
  it("keeps the draft but discards expired or invalid results", () => {
    for (const value of [
      {
        ...stored,
        resultSavedAt: now.getTime() - recommendationResultLifetime,
      },
      { ...stored, resultSavedAt: now.getTime() + 1 },
      { ...stored, result: { data: [] } },
    ]) {
      const session = parseRecommendationSession(JSON.stringify(value), now);
      expect(session?.draft).toEqual(stored.draft);
      expect(session?.result).toBeNull();
    }
  });
  it("rejects corrupted storage and invalid origins", () => {
    expect(parseRecommendationSession("broken", now)).toBeNull();
    expect(
      parseRecommendationSession(
        JSON.stringify({ ...stored, version: 2 }),
        now,
      ),
    ).toBeNull();
    expect(
      parseRecommendationSession(
        JSON.stringify({
          ...stored,
          draft: {
            ...stored.draft,
            origin: { ...stored.draft.origin, value: "unknown" },
          },
        }),
        now,
      ),
    ).toBeNull();
  });
  it("preserves a searched village and its coordinates", () => {
    const origin = {
      id: "village:ukromnoye",
      label: "Укромное",
      context: "Симферопольский район",
      value: {
        id: "village:ukromnoye",
        name: "Укромное",
        context: "Симферопольский район",
        latitude: 45.051,
        longitude: 34.003,
      },
    };
    const session = parseRecommendationSession(
      JSON.stringify({
        ...stored,
        draft: { ...stored.draft, originQuery: "Укромное", origin },
      }),
      now,
    );
    expect(session?.draft.origin).toEqual(origin);
  });
  it("keeps an unfinished origin query without inventing a selected location", () => {
    const session = parseRecommendationSession(
      JSON.stringify({
        ...stored,
        draft: { ...stored.draft, originQuery: "Нов", origin: null },
        result: null,
      }),
      now,
    );
    expect(session?.draft.originQuery).toBe("Нов");
    expect(session?.draft.origin).toBeNull();
  });
});

it("preserves limits but drops results calculated with different limits", () => {
  const conditions = {
    minWaterTemperatureCelsius: 24,
    minWaveHeightMeters: 0.2,
    maxWaveHeightMeters: 0.6,
    maxWindSpeedMetersPerSecond: 6,
  };
  const value = {
    ...stored,
    draft: { ...stored.draft, conditions },
    result: {
      ...recommendationResponseFixture,
      context: {
        ...recommendationResponseFixture.context,
        priority: "CUSTOM" as const,
        conditions,
      },
    },
  };
  expect(
    parseRecommendationSession(JSON.stringify(value), now)?.result,
  ).not.toBeNull();
  value.result.context.conditions = {
    ...conditions,
    minWaterTemperatureCelsius: 25,
  };
  const parsed = parseRecommendationSession(JSON.stringify(value), now);
  expect(parsed?.draft.conditions).toEqual(conditions);
  expect(parsed?.result).toBeNull();
});

it("restores paused inputs while keeping ordinary search results", () => {
  const value = {
    ...stored,
    draft: {
      ...stored.draft,
      conditions: { minWaveHeightMeters: 2 },
      conditionsEnabled: false,
    },
  };
  const parsed = parseRecommendationSession(JSON.stringify(value), now)!;
  expect(parsed.draft.conditions).toEqual({ minWaveHeightMeters: 2 });
  expect(parsed.draft.conditionsEnabled).toBe(false);
  expect(parsed.result).not.toBeNull();
});

type StoredSession = {
  version: number;
  draft: RecommendationDraft;
  calendarDate: string;
  result: RecommendationResponse;
  resultSavedAt: number;
};
function matchingSession(): StoredSession {
  return structuredClone(stored);
}
const mismatches: Array<[string, (value: StoredSession) => void]> = [
  [
    "origin",
    (value) => {
      value.result.context.origin.code = "simferopol";
    },
  ],
  [
    "no selected origin",
    (value) => {
      value.draft.origin = null;
    },
  ],
  [
    "date",
    (value) => {
      value.result.context.date = "2026-09-01";
    },
  ],
  [
    "calendar date",
    (value) => {
      value.calendarDate = "2026-09-01";
      value.draft.date = "dayAfterTomorrow";
    },
  ],
  [
    "time of day",
    (value) => {
      value.draft.time = "evening";
    },
  ],
  [
    "window start",
    (value) => {
      value.result.context.visitWindow.startsAt = "2026-08-31T06:00:00.000Z";
    },
  ],
  [
    "window end",
    (value) => {
      value.result.context.visitWindow.endsAt = "2026-08-31T11:00:00.000Z";
    },
  ],
  [
    "window date",
    (value) => {
      value.result.context.visitWindow = {
        startsAt: "2026-09-01T05:00:00.000Z",
        endsAt: "2026-09-01T10:00:00.000Z",
      };
    },
  ],
  [
    "priority",
    (value) => {
      value.result.context.priority = "COMFORT";
    },
  ],
  [
    "travel limit",
    (value) => {
      value.result.context.maxTravelMinutes = 180;
    },
  ],
];
it.each(mismatches)(
  "keeps the draft and discards results for a different %s",
  (_reason, change) => {
    const value = matchingSession();
    change(value);
    expect(
      parseRecommendationSession(JSON.stringify(value), now),
    ).toMatchObject({
      draft: value.draft,
      calendarDate: value.calendarDate,
      result: null,
      resultSavedAt: null,
    });
  },
);

function positionedSession(): StoredSession {
  const value = matchingSession();
  const point = {
    id: "geolocation:current",
    name: "Лавровое",
    context: "Точность: около 30 м",
    latitude: 44.612345,
    longitude: 34.331234,
  };
  value.draft.origin = {
    id: point.id,
    label: point.name,
    context: point.context,
    value: point,
  };
  value.draft.originQuery = point.name;
  value.result.context.origin = {
    code: point.id,
    name: point.name,
    coordinates: { latitude: point.latitude, longitude: point.longitude },
  };
  return value;
}
it("restores a matching GPS point with its exact coordinates", () => {
  const value = positionedSession();
  expect(
    parseRecommendationSession(JSON.stringify(value), now)?.result,
  ).toEqual(value.result);
});
it.each(["latitude", "longitude"] as const)(
  "discards results after the GPS %s changes with the same id",
  (coordinate) => {
    const value = positionedSession();
    value.result.context.origin.coordinates[coordinate] += 0.001;
    expect(
      parseRecommendationSession(JSON.stringify(value), now),
    ).toMatchObject({ draft: value.draft, result: null, resultSavedAt: null });
  },
);
it("restores active custom conditions independently of the inactive priority", () => {
  const value = matchingSession();
  value.draft.conditions = { dryWeather: true, minAirTemperatureCelsius: 10 };
  value.draft.conditionsEnabled = true;
  value.draft.priority = "comfort";
  value.result.context.conditions = { ...value.draft.conditions };
  value.result.context.priority = "CUSTOM";
  expect(
    parseRecommendationSession(JSON.stringify(value), now)?.result,
  ).toEqual(value.result);
});
it("does not restore an ordinary score as a custom-filter result", () => {
  const value = matchingSession();
  value.draft.conditions = { dryWeather: true };
  value.result.context.conditions = { dryWeather: true };
  expect(
    parseRecommendationSession(JSON.stringify(value), now)?.result,
  ).toBeNull();
});
it("keeps a fresh matching result across Crimea midnight", () => {
  const value = matchingSession();
  value.resultSavedAt = Date.parse("2026-08-30T20:55:00Z");
  expect(
    parseRecommendationSession(
      JSON.stringify(value),
      new Date("2026-08-30T21:05:00Z"),
    ),
  ).toMatchObject({ draft: { date: "today" }, result: value.result });
});
it("drops results when the displayed time automatically moves to the next period", () => {
  const value = matchingSession();
  value.draft.date = "today";
  value.resultSavedAt = Date.parse("2026-08-31T08:55:00Z");
  expect(
    parseRecommendationSession(
      JSON.stringify(value),
      new Date(value.resultSavedAt),
    )?.result,
  ).not.toBeNull();
  expect(
    parseRecommendationSession(
      JSON.stringify(value),
      new Date("2026-08-31T09:05:00Z"),
    )?.result,
  ).toBeNull();
});
it("drops results when today's remaining time moves the displayed date to tomorrow", () => {
  const value = matchingSession();
  value.draft.date = "today";
  value.draft.time = "evening";
  value.result.context.visitWindow = {
    startsAt: "2026-08-31T12:00:00Z",
    endsAt: "2026-08-31T17:00:00Z",
  };
  value.resultSavedAt = Date.parse("2026-08-31T15:55:00Z");
  expect(
    parseRecommendationSession(
      JSON.stringify(value),
      new Date(value.resultSavedAt),
    )?.result,
  ).not.toBeNull();
  expect(
    parseRecommendationSession(
      JSON.stringify(value),
      new Date("2026-08-31T16:05:00Z"),
    )?.result,
  ).toBeNull();
});
