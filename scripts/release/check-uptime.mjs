import { checkUptime } from "./uptime-check.mjs";

try {
  if (!process.env.DEPLOYMENT_WEB_URL) throw new Error("Set DEPLOYMENT_WEB_URL to the deployed website origin");
  const results = await checkUptime({ webUrl: process.env.DEPLOYMENT_WEB_URL });
  for (const result of results) console.log((result.ok ? "PASS" : "FAIL") + " " + result.name + ": " + result.url + (result.error ? " — " + result.error : ""));
  if (results.some(result => !result.ok)) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
