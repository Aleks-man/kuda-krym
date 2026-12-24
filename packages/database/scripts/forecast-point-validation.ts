import { setTimeout as delay } from "node:timers/promises";

type Parameters = Readonly<Record<string, string>>;
type Result = Readonly<{ available: boolean; reason?: string }>;

export function hasForecastMeasurements(payload: unknown, variables: readonly string[]): boolean {
  if (!payload || typeof payload !== "object" || variables.length === 0) return false;
  const hourly = (payload as { hourly?: unknown }).hourly;
  if (!hourly || typeof hourly !== "object") return false;
  const fields = hourly as Record<string, unknown>;
  const time = fields.time;
  if (!Array.isArray(time) || time.length === 0 || !time.every(value => typeof value === "string" && Number.isFinite(Date.parse(value)))) return false;
  return variables.every(name => {
    const values = fields[name];
    return Array.isArray(values) && values.length === time.length
      && values.every(value => value === null || (typeof value === "number" && Number.isFinite(value)))
      && values.some(value => typeof value === "number" && Number.isFinite(value));
  });
}

export async function requestForecast(
  baseUrl: string,
  parameters: Parameters,
  { fetchImpl = fetch, wait = delay }: { fetchImpl?: typeof fetch; wait?: (ms: number) => Promise<unknown> } = {},
): Promise<Result> {
  const url = new URL(baseUrl);
  for (const [name, value] of Object.entries(parameters)) url.searchParams.set(name, value);
  url.searchParams.set("forecast_days", "1");
  const variables = (parameters.hourly ?? "").split(",").filter(Boolean);
  let reason = "No forecast measurements";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
      if (response.ok) {
        return hasForecastMeasurements(await response.json(), variables)
          ? { available: true }
          : { available: false, reason: "Missing or invalid requested hourly measurements" };
      }
      reason = "HTTP " + response.status;
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
    }
    if (attempt < 2) await wait(1_000 * (attempt + 1));
  }
  return { available: false, reason };
}
