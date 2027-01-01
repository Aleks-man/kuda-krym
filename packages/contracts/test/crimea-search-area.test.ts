import { describe, expect, it } from "vitest";
import {
  crimeaSearchBoundingBox,
  isInsideCrimeaSearchArea,
} from "../src/index.js";

describe("shared departure search area", () => {
  it("includes the rectangle boundaries used by the API and browser", () => {
    const b = crimeaSearchBoundingBox;
    for (const lat of [b.minLatitude, b.maxLatitude])
      for (const lon of [b.minLongitude, b.maxLongitude])
        expect(isInsideCrimeaSearchArea(lat, lon)).toBe(true);
  });
  it("rejects points beyond each boundary and non-finite coordinates", () => {
    const b = crimeaSearchBoundingBox;
    for (const [lat, lon] of [
      [b.minLatitude - 0.01, 34],
      [b.maxLatitude + 0.01, 34],
      [45, b.minLongitude - 0.01],
      [45, b.maxLongitude + 0.01],
      [NaN, 34],
      [45, Infinity],
    ])
      expect(isInsideCrimeaSearchArea(lat!, lon!)).toBe(false);
  });
});
