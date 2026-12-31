import { z } from "zod";

// Product controls for leisure search, not regional records or swimming safety limits.
export const seaConditionLimits = {
  minAirTemperatureCelsius: { min: -20, max: 35, step: 1 },
  minWaterTemperatureCelsius: { min: 5, max: 32, step: 1 },
  minWaveHeightMeters: { min: 0, max: 5, step: 0.1 },
  maxWaveHeightMeters: { min: 0, max: 5, step: 0.1 },
  maxWindSpeedMetersPerSecond: { min: 1, max: 12, step: 1 },
} as const;
export const seaConditionMeasurementKeys = Object.keys(
  seaConditionLimits,
) as Array<keyof typeof seaConditionLimits>;
export const dryWeatherCriteria = {
  maxPrecipitationProbabilityPercent: 20,
} as const;
export const seaConditionKeySchema = z.enum([
  "minAirTemperatureCelsius",
  "minWaterTemperatureCelsius",
  "minWaveHeightMeters",
  "maxWaveHeightMeters",
  "maxWindSpeedMetersPerSecond",
  "dryWeather",
]);
export const seaConditionKeys = seaConditionKeySchema.options;
const measurement = (key: keyof typeof seaConditionLimits) => {
  const { min, max, step } = seaConditionLimits[key];
  return z
    .number()
    .min(min)
    .max(max)
    .refine(
      (value) => Math.abs(value / step - Math.round(value / step)) < 1e-8,
      "Выберите значение с указанным шагом",
    )
    .optional();
};
export const seaConditionsSchema = z
  .object({
    minAirTemperatureCelsius: measurement("minAirTemperatureCelsius"),
    dryWeather: z.literal(true).optional(),
    minWaterTemperatureCelsius: measurement("minWaterTemperatureCelsius"),
    minWaveHeightMeters: measurement("minWaveHeightMeters"),
    maxWaveHeightMeters: measurement("maxWaveHeightMeters"),
    maxWindSpeedMetersPerSecond: measurement("maxWindSpeedMetersPerSecond"),
  })
  .strict()
  .refine(
    (value) =>
      value.minWaveHeightMeters === undefined ||
      value.maxWaveHeightMeters === undefined ||
      value.minWaveHeightMeters <= value.maxWaveHeightMeters,
    {
      message: "Минимальная волна не может быть выше максимальной",
      path: ["maxWaveHeightMeters"],
    },
  );
export type SeaConditions = z.infer<typeof seaConditionsSchema>;
export type SeaConditionKey = keyof SeaConditions;
export const hasSeaConditions = (conditions: SeaConditions) =>
  seaConditionKeys.some((key) => conditions[key] !== undefined);
export function pickSeaConditions(value: SeaConditions): SeaConditions {
  return Object.fromEntries(
    seaConditionKeys
      .filter((key) => value[key] !== undefined)
      .map((key) => [key, value[key]]),
  );
}
export function sameSeaConditions(
  left: SeaConditions,
  right: SeaConditions,
): boolean {
  return seaConditionKeys.every((key) => left[key] === right[key]);
}
