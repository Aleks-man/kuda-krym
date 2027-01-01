import { describe, expect, it, vi } from "vitest";

import { PhotonClient } from "../../src/modules/departure-locations/photon/photon.client.js";

const response = {
  features: [
    feature("Николаевка", 33.614, 44.966, "Крым"),
    feature("Николаевка", 30.8, 46.9, "Одесская область"),
  ],
};

describe("PhotonClient", () => {
  it("searches settlement layers inside Crimea and maps results", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify(response), { status: 200 }),
      );
    const client = new PhotonClient({
      fetch: fetchMock,
      baseUrl: "https://photon.example.test/",
    });

    const locations = await client.search("Нико");
    const requestedUrl = fetchMock.mock.calls[0]?.[0] as URL;

    expect(requestedUrl.searchParams.get("bbox")).toBe(
      "32.3,44.35,36.75,46.25",
    );
    expect(requestedUrl.searchParams.getAll("layer")).toEqual([
      "city",
      "locality",
      "district",
    ]);
    expect(locations).toEqual([
      {
        id: "osm:N:100",
        name: "Николаевка",
        context: "Симферопольский район",
        latitude: 44.966,
        longitude: 33.614,
      },
    ]);
    expect(requestedUrl.searchParams.has("lang")).toBe(false);
  });

  it("matches only settlement names before limiting suggestions", async () => {
    const payload = {
      features: [
        ...Array.from({ length: 8 }, () =>
          feature("Гвардейское", 34.0, 45.1, "Крым"),
        ),
        feature("Симферополь", 34.1, 44.95, "Крым"),
      ],
    };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(
        async () => new Response(JSON.stringify(payload), { status: 200 }),
      );
    const client = new PhotonClient({ fetch: fetchMock });

    const locations = await client.search(" СИМФ ");
    expect(locations.map(({ name }) => name)).toEqual(["Симферополь"]);
    expect(locations[0]?.context).toBe("Симферопольский район");
    await expect(client.search("Симферопольский район")).resolves.toEqual([]);
    expect((await client.search("гвард")).map(({ name }) => name)).toEqual(
      Array(8).fill("Гвардейское"),
    );
  });

  it("reports an upstream HTTP error", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 503 }));

    await expect(
      new PhotonClient({ fetch: fetchMock }).search("Саки"),
    ).rejects.toThrow("Photon returned status 503");
  });

  it("keeps a settlement classified as a district and drops a boundary", async () => {
    const payload = {
      features: [
        photonFeature(
          "Первомайское",
          33.864073,
          45.7124068,
          "Автономна Республіка Крим",
          "town",
        ),
        photonFeature(
          "Первомайське",
          34.063,
          45.115,
          "Автономна Республіка Крим",
          "village",
        ),
        {
          ...photonFeature(
            "Первомайское сельское поселение",
            33.8644406,
            45.7199761,
            "Автономна Республіка Крим",
            "city",
          ),
          properties: {
            ...photonFeature("", 0, 0, "", "city").properties,
            name: "Первомайское сельское поселение",
            osm_key: "boundary",
            osm_value: "administrative",
            state: "Автономна Республіка Крим",
          },
        },
      ],
    };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify(payload), { status: 200 }),
      );

    const locations = await new PhotonClient({ fetch: fetchMock }).search(
      "Первомайское",
    );

    expect(locations).toHaveLength(1);
    expect(locations[0]).toMatchObject({
      name: "Первомайское",
      latitude: 45.7124068,
      longitude: 33.864073,
    });
  });
});

function feature(
  name: string,
  longitude: number,
  latitude: number,
  state: string,
) {
  return photonFeature(name, longitude, latitude, state, "village");
}

function photonFeature(
  name: string,
  longitude: number,
  latitude: number,
  state: string,
  placeType: string,
) {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [longitude, latitude] },
    properties: {
      name,
      osm_type: "N",
      osm_id: 100,
      osm_key: "place",
      osm_value: placeType,
      county: "Симферопольский район",
      state,
      country: "Россия",
    },
  };
}

describe("Photon reverse geocoding", () => {
  it("requests Russian names for exact coordinates", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [feature("Николаевка", 33.614, 44.966, "Крым")],
        }),
      ),
    );
    const client = new PhotonClient({ fetch: fetchMock });
    expect(await client.reverse(44.966123, 33.614456)).toBe("Николаевка");
    const url = fetchMock.mock.calls[0]![0] as URL;
    expect(url.pathname).toBe("/reverse");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: "44.966123",
      lon: "33.614456",
      lang: "ru",
      limit: "1",
      radius: "1",
    });
  });
  it("reports reverse provider failures", async () => {
    const client = new PhotonClient({
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response("", { status: 503 })),
    });
    await expect(client.reverse(44.966, 33.614)).rejects.toThrow("503");
  });
});

it("uses local Russian names when the public Photon does not support lang=ru", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ lang: [{ message: "Language is not supported" }] }),
        { status: 400 },
      ),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          features: [feature("Николаевка", 33.614, 44.966, "Крым")],
        }),
      ),
    );
  expect(
    await new PhotonClient({ fetch: fetchMock }).reverse(44.966, 33.614),
  ).toBe("Николаевка");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect((fetchMock.mock.calls[1]![0] as URL).searchParams.has("lang")).toBe(
    false,
  );
});
