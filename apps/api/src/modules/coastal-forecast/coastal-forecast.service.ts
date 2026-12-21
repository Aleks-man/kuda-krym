import type { CoastalForecast } from "@kuda-krym/contracts";

import type { ForecastDays } from "../../shared/forecast/forecast-days.js";

import type { CoastalLocationRepository } from "../coastal-locations/coastal-location.repository.js";
import { mapForecastHours } from "../forecast/forecast-hour.mapper.js";
import type { MarineForecastProvider } from "../marine/marine-forecast.js";
import type { WeatherForecastProvider } from "../weather/weather-forecast.js";
import type { WeatherModelComparisonService } from "../weather/models/comparison/weather-model-comparison.service.js";
import { loadWeatherModelAgreements } from "../forecast/load-weather-model-agreements.js";
import { mapForecastFreshness } from "../forecast/freshness/forecast-freshness.mapper.js";

type CoastalForecastServiceDependencies = Readonly<{
  locationRepository: CoastalLocationRepository;
  weatherProvider: WeatherForecastProvider;
  marineProvider: MarineForecastProvider;
  modelComparisonService: Pick<WeatherModelComparisonService, "compare">;
  onMarineError?: (error: unknown) => void;
  now?: () => Date;
}>;

export class CoastalForecastService {
  private readonly now: () => Date;

  public constructor(
    private readonly dependencies: CoastalForecastServiceDependencies,
  ) {
    this.now = dependencies.now ?? (() => new Date());
  }

  public async getForecast(
    slug: string,
    days: ForecastDays,
  ): Promise<CoastalForecast | null> {
    const location =
      await this.dependencies.locationRepository.findPublishedBySlug(slug);
    if (!location) return null;

    const [weather, marine, modelAgreementLoad] = await Promise.all([
      this.dependencies.weatherProvider.getForecast({
        location: location.weatherCoordinates,
        days,
      }),
      this.dependencies.marineProvider.getForecast({
        location: location.marineCoordinates,
        days,
      }).catch((error: unknown) => {
        this.dependencies.onMarineError?.(error);
        return null;
      }),
      loadWeatherModelAgreements(
        this.dependencies.modelComparisonService,
        location.weatherCoordinates,
        days,
      ),
    ]);

    const generatedAt = this.now();

    return {
      location,
      timezone: "UTC",
      generatedAt: generatedAt.toISOString(),
      freshness: mapForecastFreshness(
        weather,
        marine,
        modelAgreementLoad.freshness,
      ),
      currentWeather: weather.current ?? null,
      dailyTemperatures: weather.dailyTemperatures ?? [],
      sunTimes: weather.sunTimes ?? [],
      hourly: mapForecastHours(weather, marine, {
        evaluatedAt: generatedAt,
        modelAgreements: modelAgreementLoad.hours,
      }),
    };
  }
}
