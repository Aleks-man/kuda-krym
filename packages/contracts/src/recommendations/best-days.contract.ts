import { z } from "zod";
import { coastalLocationSchema } from "../coastal-locations/coastal-location.contract.js";
import { forecastFreshnessSchema } from "../forecast/forecast-freshness.contract.js";
import {
  recommendationPrioritySchema,
  recommendationTimeSchema,
} from "./recommendation-request.contract.js";

export const bestDaysQuerySchema = z.object({
  priority: recommendationPrioritySchema.default("calm_sea"),
  time: recommendationTimeSchema.default("all_day"),
});
export const bestDaysResponseSchema = z.object({
  location: coastalLocationSchema,
  generatedAt: z.iso.datetime(),
  freshness: forecastFreshnessSchema,
  query: bestDaysQuerySchema,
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
          seaSurfaceTemperatureCelsius: z.number(),
          waveHeightMeters: z.number().nonnegative(),
          windSpeedMetersPerSecond: z.number().nonnegative(),
        }),
      }),
    )
    .max(7),
});
export type BestDaysQuery = z.infer<typeof bestDaysQuerySchema>;
export type BestDaysResponse = z.infer<typeof bestDaysResponseSchema>;
