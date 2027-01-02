import type { DepartureLocation } from "@kuda-krym/contracts";

import { createFetchWithTimeout } from "../../../shared/http/fetch-with-timeout.js";
import type { DepartureLocationProvider } from "../departure-location.provider.js";
import { crimeaSearchBoundingBox } from "@kuda-krym/contracts";
import { mapPhotonFeatures } from "./photon.mapper.js";
import { photonSettlementName } from "./photon-settlement-name.js";
import { photonResponseSchema } from "./photon-response.schema.js";

type PhotonClientOptions = Readonly<{
  fetch?: typeof globalThis.fetch;
  baseUrl?: string;
  timeoutMs?: number;
}>;

export class PhotonClient implements DepartureLocationProvider {
  private readonly fetch: typeof globalThis.fetch;
  private readonly baseUrl: string;

  public constructor(options: PhotonClientOptions = {}) {
    this.fetch = createFetchWithTimeout({
      ...(options.fetch !== undefined ? { fetch: options.fetch } : {}),
      ...(options.timeoutMs !== undefined
        ? { timeoutMs: options.timeoutMs }
        : {}),
    });
    this.baseUrl = options.baseUrl ?? "https://photon.komoot.io/";
  }

  public async search(query: string): Promise<DepartureLocation[]> {
    const response = await this.fetch(this.createUrl(query), {
      headers: {
        accept: "application/json",
        "user-agent": "Kuda-Krym/0.1 departure-location-search",
      },
    });

    if (!response.ok) {
      throw new Error(`Photon returned status ${response.status}`);
    }

    const payload = photonResponseSchema.parse(await response.json());
    return mapPhotonFeatures(payload.features, query);
  }

  public async reverse(
    latitude: number,
    longitude: number,
  ): Promise<string | null> {
    const url = new URL("reverse", this.baseUrl);
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("lang", "ru");
    url.searchParams.set("limit", "1");
    url.searchParams.set("radius", "1");
    const signal = AbortSignal.timeout(4000);
    let response = await this.fetch(url, {
      signal,
      headers: {
        accept: "application/json",
        "user-agent": "Kuda-Krym/0.1 departure-location-search",
      },
    });
    // The public Photon instance may not have a Russian translation index.
    // Its default local names still include Russian settlements in Crimea.
    if (response.status === 400) {
      url.searchParams.delete("lang");
      response = await this.fetch(url, {
        signal,
        headers: {
          accept: "application/json",
          "user-agent": "Kuda-Krym/0.1 departure-location-search",
        },
      });
    }
    if (!response.ok)
      throw new Error("Photon returned status " + response.status);
    const payload = photonResponseSchema.parse(await response.json());
    return photonSettlementName(payload.features);
  }

  private createUrl(query: string): URL {
    const url = new URL("api", this.baseUrl);
    const bounds = crimeaSearchBoundingBox;

    url.searchParams.set("q", query);
    url.searchParams.set(
      "bbox",
      [
        bounds.minLongitude,
        bounds.minLatitude,
        bounds.maxLongitude,
        bounds.maxLatitude,
      ].join(","),
    );
    url.searchParams.set("limit", "12");
    url.searchParams.append("layer", "city");
    url.searchParams.append("layer", "locality");
    url.searchParams.append("layer", "district");
    return url;
  }
}
