const maximumAgeMs = 2 * 60 * 60 * 1000;

export function validateForecastMarkup(html, { marine = false, now = new Date() } = {}) {
  // Match a rendered element, not forecast text serialized in a Next.js script.
  const section = html.match(/<section\b[^>]*\baria-labelledby="forecast-title"[^>]*>/)?.[0];
  if (!section) return "Forecast is missing from the rendered page";
  for (const source of marine ? ["weather", "marine"] : ["weather"]) {
    if (!section.includes('data-' + source + '-available="true"')) return source + " measurements are unavailable";
    const value = section.match(new RegExp('data-' + source + '-updated-at="([^"]+)"'))?.[1];
    const timestamp = Date.parse(value ?? "");
    const age = now.getTime() - timestamp;
    if (!Number.isFinite(timestamp) || age > maximumAgeMs || age < -5 * 60_000) return source + " timestamp is missing, stale or in the future";
  }
  return null;
}

export async function checkUptime({ webUrl, fetchImpl = fetch, now = new Date() }) {
  const origin = new URL(webUrl);
  if (origin.pathname !== "/" || origin.search || origin.hash || !["http:", "https:"].includes(origin.protocol) || origin.username || origin.password) throw new Error("DEPLOYMENT_WEB_URL must contain only an HTTP(S) origin");
  return Promise.all([
    { name: "home", path: "/" },
    { name: "city forecast", path: "/cities/simferopol", forecast: true },
    { name: "coastal weather and marine forecast", path: "/coast/yalta", forecast: true, marine: true },
  ].map(async check => {
    const url = new URL(check.path, origin);
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(25_000), headers: { accept: "text/html", "cache-control": "no-cache" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      if (!response.headers.get("content-type")?.includes("text/html")) throw new Error("Expected an HTML response");
      const html = await response.text();
      const error = check.forecast ? validateForecastMarkup(html, { marine: check.marine, now }) : /<main\b/.test(html) ? null : "Main content is missing";
      return { name: check.name, url: url.href, ok: error === null, ...(error ? { error } : {}) };
    } catch (error) {
      return { name: check.name, url: url.href, ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }));
}
