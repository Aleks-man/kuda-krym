import type { RecommendationResponse } from "@kuda-krym/contracts";

import type { RecommendationCalculation } from "./recommendation-calculation.js";
import { mapRecommendationTravel } from "./recommendation-travel.mapper.js";

export function mapRecommendationResponse(
  calculation: RecommendationCalculation,
): RecommendationResponse {
  return {
    data: calculation.recommendations.map((recommendation) => ({
      position: recommendation.position,
      beach: {
        id: recommendation.candidate.id,
        slug: recommendation.candidate.slug,
        name: recommendation.candidate.name,
        coastalLocation: recommendation.candidate.coastalLocation ?? null,
        coordinates: {
          latitude: recommendation.candidate.latitude,
          longitude: recommendation.candidate.longitude,
        },
        surface: recommendation.candidate.surface,
        childSuitability: recommendation.candidate.childSuitability,
      },
      score: recommendation.score,
      rawScore: recommendation.rawScore,
      confidencePercent: recommendation.confidencePercent,
      freshness: recommendation.freshness,
      hourCount: recommendation.hourCount,
      travel: mapRecommendationTravel(
        recommendation.candidate.id,
        calculation.candidateRoutes,
      ),
      components: recommendation.components,
      conditions: recommendation.averages,
    })),
    context: {
      origin: {
        code: calculation.context.origin.code,
        name: calculation.context.origin.name,
        coordinates: {
          latitude: calculation.context.origin.latitude,
          longitude: calculation.context.origin.longitude,
        },
      },
      date: calculation.context.date,
      visitWindow: calculation.context.visitWindow,
      priority: calculation.context.priority,
      maxTravelMinutes: calculation.context.maxTravelMinutes,
      ...(calculation.context.conditions ? { conditions: calculation.context.conditions } : {}),
    },
    meta: {
      ...(calculation.context.conditions ? {conditionExclusions: [...new Set(calculation.failures.flatMap(failure => failure.code === "CUSTOM_CONDITIONS_NOT_MET" ? failure.conditions : []))]} : {}),
      ...(calculation.meta.timedOut ? { timedOut: true } : {}),
      candidateCount: calculation.meta.candidateCount,
      recommendationCount: calculation.meta.recommendationCount,
      unavailableCount: calculation.meta.failureCount,
    },
  };
}
