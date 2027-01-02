import { departureLocationReverseResponseSchema } from "@kuda-krym/contracts";

export async function reverseDepartureLocation(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<string | null> {
  const url = new URL(
    "/api/departure-locations/reverse",
    window.location.origin,
  );
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Location lookup failed");
  return departureLocationReverseResponseSchema.parse(await response.json())
    .data.name;
}
