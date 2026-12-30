import type { SeaConditionKey, ForecastFreshness } from "@kuda-krym/contracts";
import type { RecommendationCandidate } from "../candidates/recommendation-candidate.js";
import type { RecommendationContext } from "../context/recommendation-context.js";
import type { CandidateForecastFailure } from "../forecasts/candidate-forecast.js";

export type CandidateWindowSummary = Readonly<{
  candidate: RecommendationCandidate;
  visitWindow: RecommendationContext["visitWindow"];
  hourCount: number;
  freshness: ForecastFreshness;
  freshnessPercent: number;
  scores: Readonly<{
    sea: number | null;
    weather: number | null;
    seaCoveragePercent: number;
    weatherCoveragePercent: number;
  }>;
  averages: Readonly<{
    airTemperatureCelsius: number | null;
    seaSurfaceTemperatureCelsius: number | null;
    waveHeightMeters: number | null;
    maximumWaveHeightMeters?: number | null;
    windSpeedMetersPerSecond: number | null;
    precipitationProbabilityPercent: number | null;
  }>;
}>;

export type CandidateWindowFailure =
  | CandidateForecastFailure
  | Readonly<{
      candidateId: string;
      slug: string;
      code: "NO_FORECAST_IN_VISIT_WINDOW";
    }>
  | Readonly<{
      candidateId: string;
      slug: string;
      code: "CUSTOM_CONDITIONS_NOT_MET";
      conditions: SeaConditionKey[];
    }>;

export type CandidateWindowBatch = Readonly<{
  available: CandidateWindowSummary[];
  failures: CandidateWindowFailure[];
}>;
