import type { SeaConditions, SeaConditionKey } from "@kuda-krym/contracts";

export function describeSeaConditionExclusions(
  keys: SeaConditionKey[] | undefined,
  conditions: SeaConditions | undefined,
): string | null {
  if (!keys?.length || !conditions) return null;
  const descriptions: Record<SeaConditionKey, string> = {
    minAirTemperatureCelsius:
      "воздух не холоднее " + conditions.minAirTemperatureCelsius + " °C",
    dryWeather: "без осадков",
    minWaterTemperatureCelsius:
      "вода не холоднее " + conditions.minWaterTemperatureCelsius + " °C",
    minWaveHeightMeters:
      "волны от " + conditions.minWaveHeightMeters?.toLocaleString("ru") + " м",
    maxWaveHeightMeters:
      "волны до " + conditions.maxWaveHeightMeters?.toLocaleString("ru") + " м",
    maxWindSpeedMetersPerSecond:
      "ветер до " + conditions.maxWindSpeedMetersPerSecond + " м/с",
  };
  const failed = keys
    .filter((key) => conditions[key] !== undefined)
    .map((key) => descriptions[key]);
  return failed.length
    ? "В прогнозе не подтвердились ограничения: " +
        failed.join("; ") +
        ". Попробуйте их смягчить."
    : null;
}
