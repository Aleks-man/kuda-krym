import assert from "node:assert/strict";
import test from "node:test";
import { checkUptime, validateForecastMarkup } from "./uptime-check.mjs";
const now = new Date("2026-12-24T12:00:00Z");
const markup = (time = now.toISOString(), marine = true) => '<section aria-labelledby="forecast-title" data-weather-available="true" data-weather-updated-at="' + time + '" data-marine-available="' + marine + '" data-marine-updated-at="' + time + '"></section>';

test("checks actual forecast availability and source ages", () => {
  assert.equal(validateForecastMarkup(markup(), { marine: true, now }), null);
  assert.match(validateForecastMarkup(markup(now.toISOString(), false), { marine: true, now }), /marine measurements/);
  assert.equal(validateForecastMarkup(markup(now.toISOString(), false), { now }), null);
  for (const time of ["invalid", "2026-12-24T09:00:00Z", "2026-12-24T13:00:00Z"]) assert.match(validateForecastMarkup(markup(time), { now }), /timestamp/);
  assert.match(validateForecastMarkup('<script>forecast-title data-weather-available="true"</script>', { now }), /missing/);
  assert.match(validateForecastMarkup(markup().replace('data-weather-available="true"', 'data-weather-available="false"'), { now }), /weather measurements/);
});

test("an available homepage cannot hide a missing forecast", async () => {
  const results = await checkUptime({ webUrl: "https://example.test", now, fetchImpl: async url => new Response(new URL(url).pathname === "/" ? "<main>Home</main>" : "<main>Forecast temporarily unavailable</main>", { headers: { "content-type": "text/html" } }) });
  assert.equal(results[0].ok, true);
  assert.equal(results[1].ok, false);
  assert.equal(results[2].ok, false);
});

test("reports HTTP, network and content errors without exposing response bodies", async () => {
  let calls = 0;
  const results = await checkUptime({ webUrl: "https://example.test", now, fetchImpl: async () => { calls++; if (calls === 1) throw Error("timeout"); return calls === 2 ? new Response("secret", { status: 503 }) : Response.json({ secret: true }); } });
  assert.ok(results.every(result => !result.ok));
  assert.ok(results.every(result => !result.error.includes("secret")));
});

test("passes healthy rendered pages and rejects non-origin targets", async () => {
  const results = await checkUptime({ webUrl: "https://example.test", now, fetchImpl: async url => new Response(new URL(url).pathname === "/" ? "<main>Home</main>" : markup(), { headers: { "content-type": "text/html; charset=utf-8" } }) });
  assert.ok(results.every(result => result.ok));
  await assert.rejects(checkUptime({ webUrl: "https://example.test/path" }), /origin/);
});
