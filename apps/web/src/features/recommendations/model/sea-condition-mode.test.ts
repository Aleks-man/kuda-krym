import { describe, expect, it } from "vitest";
import { getActiveSeaConditions } from "./sea-condition-mode";
describe("custom conditions mode", () => {
  it("omits paused bounds without changing saved values", () => {
    const saved = { minWaveHeightMeters: 2, maxWaveHeightMeters: 5 };
    expect(getActiveSeaConditions(saved, false)).toEqual({});
    expect(getActiveSeaConditions(saved, true)).toEqual(saved);
    expect(saved).toEqual({ minWaveHeightMeters: 2, maxWaveHeightMeters: 5 });
  });
  it("keeps existing stored active conditions working", () => {
    expect(getActiveSeaConditions({ minWaveHeightMeters: 1 })).toEqual({
      minWaveHeightMeters: 1,
    });
    expect(getActiveSeaConditions({})).toEqual({});
  });
});
