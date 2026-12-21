import { describe, expect, it } from "vitest";
import { dailyTemperatureSchema } from "../src/index.js";
describe("daily temperature contract", () => {
  it("accepts negative, zero and equal extrema", () => {
    for (const [minimumCelsius, maximumCelsius] of [[-12.5, -2], [0, 0], [-4, 19.2]]) {
      expect(dailyTemperatureSchema.safeParse({ date: "2026-08-20", minimumCelsius, maximumCelsius }).success).toBe(true);
    }
  });
  it.each([
    { date: "2026-02-30", minimumCelsius: 1, maximumCelsius: 2 },
    { date: "2026-08-20", minimumCelsius: 3, maximumCelsius: 2 },
    { date: "2026-08-20", minimumCelsius: null, maximumCelsius: 2 },
    { date: "2026-08-20", minimumCelsius: 0, maximumCelsius: Infinity },
  ])("rejects invalid daily values: %j", value => {
    expect(dailyTemperatureSchema.safeParse(value).success).toBe(false);
  });
});
