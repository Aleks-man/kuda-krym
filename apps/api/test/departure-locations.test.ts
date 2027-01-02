import {
  departureLocationSearchResponseSchema,
  type DepartureLocation,
} from "@kuda-krym/contracts";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createTestApp } from "./support/create-test-app.js";

const nikolaevka: DepartureLocation = {
  id: "osm:N:100",
  name: "Николаевка",
  context: "Симферопольский район · Крым",
  latitude: 44.966,
  longitude: 33.614,
};

describe("departure locations API", () => {
  it("returns matching settlement suggestions", async () => {
    const response = await request(
      createTestApp({ departureLocations: [nikolaevka] }),
    ).get("/api/departure-locations?query=Нико");

    expect(response.status).toBe(200);
    expect(departureLocationSearchResponseSchema.parse(response.body)).toEqual({
      data: [nikolaevka],
    });
  });

  it("rejects a query shorter than two characters", async () => {
    const response = await request(createTestApp()).get(
      "/api/departure-locations?query=Н",
    );

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_DEPARTURE_LOCATION_QUERY");
  });

  it("reports an unavailable location provider", async () => {
    const response = await request(
      createTestApp({
        departureLocationError: new Error("Photon unavailable"),
      }),
    ).get("/api/departure-locations?query=Нико");

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("LOCATION_PROVIDER_UNAVAILABLE");
  });
});

describe("reverse departure location API", () => {
  it("returns the settlement name without caching the coordinates", async () => {
    const response = await request(
      createTestApp({ departureLocationName: "Николаевка" }),
    ).get("/api/departure-locations/reverse?latitude=44.966&longitude=33.614");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { name: "Николаевка" } });
    expect(response.headers["cache-control"]).toBe("no-store");
  });
  it.each([
    "",
    "?latitude=hello&longitude=33.6",
    "?latitude=55&longitude=37",
    "?latitude=44.9",
  ])("rejects invalid coordinates %s", async (query) => {
    const response = await request(createTestApp()).get(
      "/api/departure-locations/reverse" + query,
    );
    expect(response.status).toBe(400);
  });
  it("allows an unknown settlement", async () => {
    const response = await request(createTestApp()).get(
      "/api/departure-locations/reverse?latitude=44.966&longitude=33.614",
    );
    expect(response.body).toEqual({ data: { name: null } });
  });
  it("handles a failed reverse lookup", async () => {
    const response = await request(
      createTestApp({ departureLocationError: new Error("offline") }),
    ).get("/api/departure-locations/reverse?latitude=44.966&longitude=33.614");
    expect(response.status).toBe(502);
  });
});
