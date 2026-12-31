import type { SeaConditions } from "@kuda-krym/contracts";
import type { ForecastDays } from "../../../shared/forecast/forecast-days.js";

export type RecommendationOrigin = Readonly<{
  code: string;
  name: string;
  latitude: number;
  longitude: number;
}>;

export type RecommendationContext = Readonly<{
  origin: RecommendationOrigin;
  date: string;
  forecastDays: ForecastDays;
  visitWindow: Readonly<{
    startsAt: string;
    endsAt: string;
  }>;
  priority: "CALM_SEA" | "WARM_WATER" | "COMFORT" | "CUSTOM";
  maxTravelMinutes: number;
  conditions?: SeaConditions;
}>;
