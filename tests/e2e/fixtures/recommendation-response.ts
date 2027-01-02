import type {
  RecommendationRequest,
  RecommendationResponse,
} from "@kuda-krym/contracts";
import {
  hasSeaConditions,
  pickSeaConditions,
} from "../../../packages/contracts/src/recommendations/sea-conditions.contract";
import { recommendationVisitWindows } from "../../../packages/contracts/src/recommendations/visit-windows";

export const recommendationResponseFixture = {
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
      startsAt: "2026-08-31T06:00:00.000Z",
      endsAt: "2026-08-31T10:00:00.000Z",
    },
    priority: "WARM_WATER",
    maxTravelMinutes: 60,
  },
  meta: {
    candidateCount: 12,
    recommendationCount: 1,
    unavailableCount: 0,
  },
} satisfies RecommendationResponse;

export function recommendationContextForRequest(
  request: RecommendationRequest,
): RecommendationResponse["context"] {
  const window = recommendationVisitWindows[request.time];
  const origin = request.origin;
  return {
    ...recommendationResponseFixture.context,
    origin:
      typeof origin === "string"
        ? { ...recommendationResponseFixture.context.origin, code: origin }
        : {
            code: origin.id,
            name: origin.name,
            coordinates: {
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
          },
    date: request.date,
    visitWindow: {
      startsAt: new Date(
        request.date + "T" + window.startsAt + ":00+03:00",
      ).toISOString(),
      endsAt: new Date(
        request.date + "T" + window.endsAt + ":00+03:00",
      ).toISOString(),
    },
    priority: hasSeaConditions(request)
      ? "CUSTOM"
      : {
          calm_sea: "CALM_SEA" as const,
          warm_water: "WARM_WATER" as const,
          comfort: "COMFORT" as const,
        }[request.priority],
    maxTravelMinutes: request.maxTravelMinutes,
    ...(hasSeaConditions(request)
      ? { conditions: pickSeaConditions(request) }
      : {}),
  };
}
