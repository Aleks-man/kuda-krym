import { z } from "zod";
import { forecastConfidenceSchema } from "./forecast-confidence.contract.js";

export const forecastCoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const scoreFactorSchema = z.object({
  name: z.enum([
    "waveHeight",
    "windSpeed",
    "waterTemperature",
    "windGust",
    "airTemperature",
    "precipitationProbability",
    "precipitationAmount",
    "cloudCover",
  ]),
  score: z.number().int().min(0).max(100).nullable(),
  weight: z.number().positive().max(1),
});

const conditionsScoreSchema = z.object({
  score: z.number().int().min(0).max(100).nullable(),
  coveragePercent: z.number().int().min(0).max(100),
  factors: z.array(scoreFactorSchema),
});

export const forecastHourSchema = z.object({
  time: z.string().min(1),
  weather: z.object({
    temperatureCelsius: z.number(),
    // Older API responses may omit this field during a rolling deployment.
    surfacePressureHpa: z.number().positive().nullable().optional(),
    visibilityMeters: z.number().nonnegative().nullable().optional(),
    uvIndex: z.number().nonnegative().nullable().optional(),
    apparentTemperatureCelsius: z.number().nullable().optional(),
    relativeHumidityPercent: z.number().min(0).max(100).nullable().optional(),
    precipitationProbabilityPercent: z.number().min(0).max(100),
    // Total precipitation, including snow, in millimeters of water equivalent.
    precipitationMillimeters: z.number().nonnegative(),
    // Optional for cached forecasts and rolling deployments. Snowfall is in cm.
    weatherCode: z.number().int().min(0).max(99).nullable().optional(),
    rainMillimeters: z.number().nonnegative().nullable().optional(),
    showersMillimeters: z.number().nonnegative().nullable().optional(),
    snowfallCentimeters: z.number().nonnegative().nullable().optional(),
    windSpeedMetersPerSecond: z.number().nonnegative(),
    windDirectionDegrees: z.number().min(0).max(360),
    windGustMetersPerSecond: z.number().nonnegative(),
    cloudCoverPercent: z.number().min(0).max(100),
  }),
  marine: z.object({
    seaSurfaceTemperatureCelsius: z.number().nullable(),
    waveHeightMeters: z.number().nonnegative().nullable(),
    waveDirectionDegrees: z.number().min(0).max(360).nullable(),
    wavePeriodSeconds: z.number().nonnegative().nullable(),
  }),
  scores: z.object({
    sea: conditionsScoreSchema,
    weather: conditionsScoreSchema,
  }),
  confidence: forecastConfidenceSchema,
});

export type ForecastHour = z.infer<typeof forecastHourSchema>;
