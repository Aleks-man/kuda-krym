import assert from "node:assert/strict";
import test from "node:test";
import { hasForecastMeasurements, requestForecast } from "./forecast-point-validation.js";

const variables = ["wave_height", "sea_surface_temperature"];
const payload = (wave: unknown[] = [null, 0.3], water: unknown[] = [18, 19]) => ({ hourly: { time: ["2026-12-24T00:00", "2026-12-24T01:00"], wave_height: wave, sea_surface_temperature: water } });

test("requires real measurements for every requested variable, not timestamps", () => {
  assert.equal(hasForecastMeasurements(payload(), variables), true);
  assert.equal(hasForecastMeasurements(payload([0, 0], [0, 0]), variables), true);
  for (const input of [payload([null, null]), payload([1]), payload(["0", "1"]), payload([NaN, 1]), { hourly: { time: ["2026-12-24T00:00"] } }, null]) {
    assert.equal(hasForecastMeasurements(input, variables), false);
  }
  assert.equal(hasForecastMeasurements(payload(), []), false);
});

test("retries transient failures and returns an actionable failure reason", async () => {
  let attempts = 0;
  const waits: number[] = [];
  const result = await requestForecast("https://example.test/forecast", { hourly: variables.join(",") }, {
    fetchImpl: async () => { attempts++; if (attempts === 1) throw new Error("network timeout"); return attempts === 2 ? new Response(null, { status: 503 }) : Response.json(payload()); },
    wait: async ms => { waits.push(ms); },
  });
  assert.deepEqual(result, { available: true });
  assert.deepEqual(waits, [1000, 2000]);
  assert.equal(attempts, 3);
});

test("does not retry permanent HTTP errors or missing measurements", async () => {
  for (const response of [new Response(null, { status: 400 }), Response.json(payload([null, null]))]) {
    let attempts = 0;
    const result = await requestForecast("https://example.test/forecast", { hourly: variables.join(",") }, { fetchImpl: async () => { attempts++; return response; }, wait: async () => assert.fail("Unexpected retry") });
    assert.equal(result.available, false);
    assert.ok(result.reason);
    assert.equal(attempts, 1);
  }
});

test("stops after three failed attempts", async () => {
  let attempts = 0;
  const result = await requestForecast("https://example.test/forecast", { hourly: variables.join(",") }, { fetchImpl: async () => { attempts++; return new Response(null, { status: 429 }); }, wait: async () => {} });
  assert.deepEqual(result, { available: false, reason: "HTTP 429" });
  assert.equal(attempts, 3);
});
