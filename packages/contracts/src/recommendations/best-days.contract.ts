import { z } from "zod";
import {
  seaConditionsSchema,
  seaConditionMeasurementKeys,
  seaConditionKeySchema,
} from "./sea-conditions.contract.js";
import { coastalLocationSchema } from "../coastal-locations/coastal-location.contract.js";
import { forecastFreshnessSchema } from "../forecast/forecast-freshness.contract.js";
import {
  recommendationPrioritySchema,
  recommendationTimeSchema,
} from "./recommendation-request.contract.js";

export const bestDaysQuerySchema = seaConditionsSchema.safeExtend({
  priority: recommendationPrioritySchema.default("calm_sea"),
  time: recommendationTimeSchema.default("all_day"),
});
export const bestDaysResponseSchema = z.object({
  location: coastalLocationSchema,
  generatedAt: z.iso.datetime(),
  freshness: forecastFreshnessSchema,
  query: bestDaysQuerySchema,
  conditionExclusions: z.array(seaConditionKeySchema).optional(),
  data: z
    .array(
      z.object({
        date: z.iso.date(),
        startsAt: z.iso.datetime(),
        endsAt: z.iso.datetime(),
        score: z.number().int().min(0).max(100),
        confidencePercent: z.number().int().min(0).max(100),
        limitation: z.string().nullable(),
        conditions: z.object({
          airTemperatureCelsius: z.number(),
          seaSurfaceTemperatureCelsius: z.number().nullable(),
          waveHeightMeters: z.number().nonnegative().nullable(),
          windSpeedMetersPerSecond: z.number().nonnegative(),
        }),
      }),
    )
    .max(7),
});
export type BestDaysQuery = z.infer<typeof bestDaysQuerySchema>;
export type BestDaysResponse = z.infer<typeof bestDaysResponseSchema>;

// Query strings need explicit numeric decoding; JSON bodies remain strictly typed.
export const bestDaysQueryParamsSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const query = { ...value } as Record<string, unknown>;
  for (const key of seaConditionMeasurementKeys) {
    if (typeof query[key] === "string" && query[key].trim() !== "")
      query[key] = Number(query[key]);
  }
  if (query.dryWeather === "true") query.dryWeather = true;
  return query;
}, bestDaysQuerySchema);
