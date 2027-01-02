import {
  hasSeaConditions,
  recommendationVisitWindows,
  sameSeaConditions,
  type RecommendationRequest,
  type RecommendationResponse,
} from "@kuda-krym/contracts";

const priorities = {
  calm_sea: "CALM_SEA",
  warm_water: "WARM_WATER",
  comfort: "COMFORT",
} as const;

export function recommendationResultMatchesRequest(
  result: RecommendationResponse,
  request: RecommendationRequest,
  now: Date,
): boolean {
  const { context } = result;
  const origin = request.origin;
  const originMatches =
    typeof origin === "string"
      ? context.origin.code === origin
      : context.origin.code === origin.id &&
        context.origin.coordinates.latitude === origin.latitude &&
        context.origin.coordinates.longitude === origin.longitude;
  const window = recommendationVisitWindows[request.time];
  const startsAt = Date.parse(
    request.date + "T" + window.startsAt + ":00+03:00",
  );
  const endsAt = Date.parse(request.date + "T" + window.endsAt + ":00+03:00");

  return (
    originMatches &&
    context.date === request.date &&
    Date.parse(context.visitWindow.startsAt) === startsAt &&
    Date.parse(context.visitWindow.endsAt) === endsAt &&
    endsAt > now.getTime() &&
    context.priority ===
      (hasSeaConditions(request) ? "CUSTOM" : priorities[request.priority]) &&
    context.maxTravelMinutes === request.maxTravelMinutes &&
    sameSeaConditions(request, context.conditions ?? {})
  );
}
