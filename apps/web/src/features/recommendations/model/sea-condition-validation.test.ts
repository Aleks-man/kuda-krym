import { describe, expect, it } from "vitest";
import { seaConditionLimits, seaConditionsSchema } from "@kuda-krym/contracts";
import { getSeaConditionError } from "./sea-condition-validation";

describe("custom condition input validation", () => {
  for (const key of Object.keys(seaConditionLimits) as Array<
    keyof typeof seaConditionLimits
  >) {
    it("matches the shared request contract for " + key, () => {
      const { min, max, step } = seaConditionLimits[key];
      for (const value of [
        undefined,
        min,
        max,
        min - step,
        max + step,
        min + step,
        min + step / 2,
        NaN,
        Infinity,
      ]) {
        expect(
          getSeaConditionError(key, value) === undefined,
          String(value),
        ).toBe(seaConditionsSchema.safeParse({ [key]: value }).success);
      }
    });
  }
  it("explains out-of-range values before checking the step", () => {
    expect(getSeaConditionError("minAirTemperatureCelsius", -50)).toBe(
      "Введите значение от -20 до 35 °C.",
    );
    expect(getSeaConditionError("maxWaveHeightMeters", 0.25)).toBe(
      "Введите значение с шагом 0,1 м.",
    );
    expect(getSeaConditionError("minWaterTemperatureCelsius", 20.5)).toBe(
      "Введите целое число.",
    );
  });
  it("distinguishes an empty optional field from an unfinished number", () => {
    expect(
      getSeaConditionError("minAirTemperatureCelsius", undefined),
    ).toBeUndefined();
    expect(
      getSeaConditionError("minAirTemperatureCelsius", undefined, true),
    ).toBe("Введите число.");
    expect(getSeaConditionError("minAirTemperatureCelsius", 0)).toBeUndefined();
    expect(
      getSeaConditionError("minAirTemperatureCelsius", -5),
    ).toBeUndefined();
  });
});
