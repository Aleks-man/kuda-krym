import { seaConditionLimits } from "@kuda-krym/contracts";

type MeasurementKey = keyof typeof seaConditionLimits;

export function getSeaConditionError(
  key: MeasurementKey,
  value: number | undefined,
  badInput = false,
): string | undefined {
  if (badInput || (value !== undefined && !Number.isFinite(value)))
    return "Введите число.";
  if (value === undefined) return undefined;
  const { min, max, step } = seaConditionLimits[key];
  const unit = key.includes("Temperature")
    ? "°C"
    : key === "maxWindSpeedMetersPerSecond"
      ? "м/с"
      : "м";
  if (value < min || value > max)
    return (
      "Введите значение от " +
      min.toLocaleString("ru") +
      " до " +
      max.toLocaleString("ru") +
      " " +
      unit +
      "."
    );
  if (Math.abs(value / step - Math.round(value / step)) >= 1e-8)
    return step === 1
      ? "Введите целое число."
      : "Введите значение с шагом " +
          step.toLocaleString("ru") +
          " " +
          unit +
          ".";
  return undefined;
}
