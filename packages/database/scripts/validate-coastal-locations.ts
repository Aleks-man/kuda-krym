import { requestForecast } from "./forecast-point-validation.js";
import { seedCoastalLocations } from "../prisma/seed-data/coastal-locations.js";

const weatherUrl = "https://api.open-meteo.com/v1/forecast";
const marineUrl = "https://marine-api.open-meteo.com/v1/marine";
const failures: string[] = [];

for (const location of seedCoastalLocations) {
  const [weather, marine] = await Promise.all([
    requestForecast(weatherUrl, {
      latitude: location.weatherLatitude,
      longitude: location.weatherLongitude,
      hourly: "temperature_2m,wind_speed_10m",
    }),
    requestForecast(marineUrl, {
      latitude: location.marineLatitude,
      longitude: location.marineLongitude,
      hourly: "wave_height,sea_surface_temperature",
      cell_selection: "sea",
    }),
  ]);

  if (!weather.available) failures.push(`${location.slug}: weather unavailable (${weather.reason})`);
  if (!marine.available) failures.push(`${location.slug}: marine unavailable (${marine.reason})`);
}

if (failures.length > 0) {
  throw new Error(`Invalid coastal forecast points:\n${failures.join("\n")}`);
}

console.log(
  `Validated weather and marine forecasts for ${seedCoastalLocations.length} coastal locations.`,
);
