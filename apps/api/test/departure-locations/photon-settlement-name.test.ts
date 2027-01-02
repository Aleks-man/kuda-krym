import { describe, expect, it } from "vitest";
import { photonSettlementName } from "../../src/modules/departure-locations/photon/photon-settlement-name.js";
import type { PhotonFeature } from "../../src/modules/departure-locations/photon/photon-response.schema.js";
const feature = (properties: PhotonFeature["properties"]): PhotonFeature => ({
  geometry: { type: "Point", coordinates: [33.6, 44.9] },
  properties,
});
const base = { name: "Приморская улица", osm_type: "W", osm_id: 1 };
describe("Russian settlement name from reverse lookup", () => {
  it.each(["city", "town", "village", "hamlet", "isolated_dwelling"])(
    "recognizes small and large settlements: %s",
    (osm_value) => {
      expect(
        photonSettlementName([
          feature({ ...base, name: "Оленевка", osm_key: "place", osm_value }),
        ]),
      ).toBe("Оленевка");
    },
  );
  it("takes a village from an address instead of a street or parent city", () => {
    expect(
      photonSettlementName([
        feature({ ...base, village: "Лавровое", city: "Алушта" }),
      ]),
    ).toBe("Лавровое");
  });
  it("uses the parent town of a district, not the district name", () => {
    expect(
      photonSettlementName([
        feature({
          ...base,
          name: "Гагаринский район",
          osm_key: "place",
          osm_value: "suburb",
          city: "Севастополь",
        }),
      ]),
    ).toBe("Севастополь");
  });
  it.each(["Olenevka", "Оленівка", "Сімферополь", "", "Новоозернеське"])(
    "does not display an unavailable Russian name: %s",
    (name) => {
      expect(
        photonSettlementName([
          feature({ ...base, name, osm_key: "place", osm_value: "village" }),
        ]),
      ).toBeNull();
    },
  );
  it("does not label the point with a road, county or distant second result", () => {
    expect(
      photonSettlementName([
        feature({ ...base, county: "Сакский район" }),
        feature({ ...base, name: "Саки", osm_key: "place", osm_value: "town" }),
      ]),
    ).toBeNull();
    expect(photonSettlementName([])).toBeNull();
  });
});
