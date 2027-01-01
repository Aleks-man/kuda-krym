import { describe, expect, it } from "vitest";
import { recommendationOriginSchema } from "@kuda-krym/contracts";
import {
  createCurrentLocation,
  currentLocationError,
  currentLocationId,
} from "./current-location";

describe("current departure location", () => {
  it.each([
    [44.61, 33.53],
    [44.95, 34.1],
    [45.36, 36.47],
    [45.34, 32.5],
    [46.1, 33.7],
  ])(
    "preserves the actual point %s, %s without replacing it with a city centre",
    (latitude, longitude) => {
      const option = createCurrentLocation({
        latitude,
        longitude,
        accuracy: 35,
      });
      expect(option.value).toMatchObject({
        id: currentLocationId,
        name: "Моё местоположение",
        latitude,
        longitude,
      });
      expect(recommendationOriginSchema.safeParse(option.value).success).toBe(
        true,
      );
      expect(option.context).toContain("35 м");
    },
  );
  it("discloses approximate accuracy in metres or kilometres", () => {
    expect(
      createCurrentLocation({
        latitude: 44.95,
        longitude: 34.1,
        accuracy: 5400,
      }).context,
    ).toContain("5,4 км");
  });
  it("rejects out-of-area and invalid browser coordinates", () => {
    expect(() =>
      createCurrentLocation({
        latitude: 55.75,
        longitude: 37.62,
        accuracy: 20,
      }),
    ).toThrow("вне области поиска Крыма");
    for (const coords of [
      { latitude: NaN, longitude: 34.1, accuracy: 20 },
      { latitude: 44.95, longitude: Infinity, accuracy: 20 },
      { latitude: 44.95, longitude: 34.1, accuracy: -1 },
    ])
      expect(() => createCurrentLocation(coords)).toThrow(
        "корректные координаты",
      );
  });
  it("explains denial, timeout and unavailable positioning with a manual fallback", () => {
    expect(currentLocationError(1)).toContain("запрещён");
    expect(currentLocationError(3)).toContain("вовремя");
    for (const code of [1, 2, 3, 999])
      expect(currentLocationError(code)).toContain("город вручную");
  });
});
