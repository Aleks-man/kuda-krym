import type { PhotonFeature } from "./photon-response.schema.js";

const settlementTypes = new Set([
  "city",
  "town",
  "village",
  "hamlet",
  "isolated_dwelling",
]);

export function photonSettlementName(
  features: readonly PhotonFeature[],
): string | null {
  // Use the nearest address's settlement, never a street or district name.
  const properties = features[0]?.properties;
  if (!properties) return null;
  const name = (
    properties.osm_key === "place" &&
    settlementTypes.has(properties.osm_value ?? "")
      ? properties.name
      : (properties.hamlet ??
        properties.village ??
        properties.town ??
        properties.city)
  )?.trim();
  if (
    !name ||
    !/[а-яё]/iu.test(name) ||
    /[a-zіїєґ]|ське|ський|ська/iu.test(name)
  )
    return null;
  return name;
}
