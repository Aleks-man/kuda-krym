export {
  beachDetailSchema,
  type BeachDetail,
} from "./beaches/beach-detail.contract.js";
export {
  beachCatalogFilterOptionsSchema,
  beachCatalogQuerySchema,
  type BeachCatalogFilterOptions,
  type BeachCatalogQuery,
} from "./beaches/beach-catalog-filter.contract.js";
export {
  apiErrorSchema,
  type ApiError,
} from "./common/api-error.contract.js";
export {
  beachListItemSchema,
  beachListResponseSchema,
  beachCoverImageSchema,
  beachRegionSchema,
  beachSurfaceSchema,
  childSuitabilitySchema,
  type BeachListItem,
  type BeachCoverImage,
  type BeachListResponse,
} from "./beaches/beach-list.contract.js";
export {
  healthResponseSchema,
  readinessResponseSchema,
  type HealthResponse,
  type ReadinessResponse,
} from "./health/health.contract.js";
export {
  beachForecastSchema,
  type BeachForecast,
} from "./forecast/beach-forecast.contract.js";
export {
  forecastConfidenceFactorSchema,
  forecastConfidenceSchema,
  type ForecastConfidence,
  type ForecastConfidenceFactor,
} from "./forecast/forecast-confidence.contract.js";
export {
  forecastCoordinatesSchema,
  forecastHourSchema,
  type ForecastHour,
} from "./forecast/forecast-hour.contract.js";
export {
  forecastFreshnessSchema,
  forecastFreshnessStatusSchema,
  forecastSourceFreshnessSchema,
  type ForecastFreshness,
  type ForecastFreshnessStatus,
  type ForecastSourceFreshness,
} from "./forecast/forecast-freshness.contract.js";
export {
  forecastSunTimesSchema,
  type ForecastSunTimes,
} from "./forecast/forecast-sun-times.contract.js";
export {
  coastalLocationListResponseSchema,
  coastalLocationSchema,
  waterBodySchema,
  type CoastalLocation,
  type CoastalLocationListResponse,
} from "./coastal-locations/coastal-location.contract.js";
export {
  coastalLocationBeachesResponseSchema,
  type CoastalLocationBeachesResponse,
} from "./coastal-locations/coastal-location-beaches.contract.js";
export {
  placeImageSchema,
  type PlaceImage,
} from "./media/place-image.contract.js";
export {
  coastalForecastSchema,
  type CoastalForecast,
} from "./coastal-locations/coastal-forecast.contract.js";
export {
  cityForecastSchema,
  type CityForecast,
} from "./cities/city-forecast.contract.js";
export {
  departureLocationSchema,
  departureLocationSearchQuerySchema,
  departureLocationSearchResponseSchema,
  type DepartureLocation,
  type DepartureLocationSearchQuery,
  type DepartureLocationSearchResponse,
} from "./recommendations/departure-location-search.contract.js";
export {
  recommendationDateSchema,
  recommendationOriginCodeSchema,
  recommendationOriginSchema,
  recommendationPrioritySchema,
  recommendationMaxTravelMinutesSchema,
  recommendationRequestSchema,
  recommendationTimeSchema,
  type RecommendationOriginCode,
  type RecommendationRequest,
} from "./recommendations/recommendation-request.contract.js";
export {
  recommendationResponseSchema,
  type RecommendationResponse,
} from "./recommendations/recommendation-response.contract.js";
export {
  routePointSchema,
  routeRequestSchema,
  routeResponseSchema,
  type RoutePoint,
  type RouteRequest,
  type RouteResponse,
} from "./routing/route.contract.js";
export {
  weatherModelComparisonResponseSchema,
  weatherModelSchema,
  type WeatherModel,
  type WeatherModelComparisonResponse,
} from "./weather/weather-model-comparison.contract.js";


export { currentWeatherSchema, type CurrentWeather } from "./forecast/current-weather.contract.js";

export { inlandForecastLocations, getInlandForecastLocation, type InlandForecastLocation } from "./cities/inland-forecast-locations.js";

export { cityCoverImages } from "./cities/city-cover-images.js";

export { dailyTemperatureSchema, type DailyTemperature } from "./forecast/daily-temperature.contract.js";

export { bestDaysQuerySchema, bestDaysResponseSchema, type BestDaysQuery, type BestDaysResponse } from "./recommendations/best-days.contract.js";

export { dryWeatherCriteria, seaConditionMeasurementKeys, seaConditionLimits, seaConditionKeys, seaConditionsSchema, seaConditionKeySchema, hasSeaConditions, pickSeaConditions, sameSeaConditions, type SeaConditions, type SeaConditionKey } from "./recommendations/sea-conditions.contract.js";
export { bestDaysQueryParamsSchema } from "./recommendations/best-days.contract.js";

export { crimeaSearchBoundingBox, isInsideCrimeaSearchArea } from "./recommendations/crimea-search-area.js";

export { departureLocationReverseQuerySchema, departureLocationReverseResponseSchema } from "./recommendations/departure-location-reverse.contract.js";

export { recommendationVisitWindows } from "./recommendations/visit-windows.js";
