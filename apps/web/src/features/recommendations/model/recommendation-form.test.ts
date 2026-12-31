import { describe, expect, it } from "vitest";
import { createRecommendationRequest } from "./recommendation-form";
function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    origin: "yalta",
    date: "tomorrow",
    time: "morning",
    priority: "comfort",
    maxTravelMinutes: "60",
  }))
    data.set(key, value);
  return data;
}
describe("personal sea conditions in the place form", () => {
  it("keeps empty fields disabled and sends entered limits as numbers", () => {
    const data = form();
    data.set("minWaterTemperatureCelsius", "");
    expect(createRecommendationRequest(data)).not.toHaveProperty(
      "minWaterTemperatureCelsius",
    );
    data.set("minWaterTemperatureCelsius", "24");
    data.set("minWaveHeightMeters", "0");
    data.set("maxWaveHeightMeters", "0.6");
    data.set("maxWindSpeedMetersPerSecond", "6");
    expect(createRecommendationRequest(data)).toMatchObject({
      minWaterTemperatureCelsius: 24,
      minWaveHeightMeters: 0,
      maxWaveHeightMeters: 0.6,
      maxWindSpeedMetersPerSecond: 6,
    });
  });
  it("cannot bypass API limits or submit inverted waves", () => {
    const data = form();
    data.set("minWaterTemperatureCelsius", "40");
    expect(() => createRecommendationRequest(data)).toThrow();
    data.delete("minWaterTemperatureCelsius");
    data.set("minWaveHeightMeters", "1");
    data.set("maxWaveHeightMeters", "0.2");
    expect(() => createRecommendationRequest(data)).toThrow();
  });
});

it("sends zero and negative air thresholds without inventing an unchecked dry-weather filter", () => {
  const data = form();
  expect(createRecommendationRequest(data)).not.toHaveProperty("dryWeather");
  data.set("minAirTemperatureCelsius", "0");
  data.set("dryWeather", "true");
  expect(createRecommendationRequest(data)).toMatchObject({ minAirTemperatureCelsius: 0, dryWeather: true });
  data.set("minAirTemperatureCelsius", "-5");
  data.delete("dryWeather");
  expect(createRecommendationRequest(data)).toMatchObject({ minAirTemperatureCelsius: -5 });
  expect(createRecommendationRequest(data)).not.toHaveProperty("dryWeather");
});
