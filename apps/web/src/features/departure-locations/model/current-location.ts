import {
  departureLocationSchema,
  isInsideCrimeaSearchArea,
} from "@kuda-krym/contracts";
import type { DepartureLocationOption } from "./departure-location-option";

export const currentLocationId = "geolocation:current";
export const currentLocationLabel = "Моё местоположение";

export function createCurrentLocation(
  coords: Pick<GeolocationCoordinates, "latitude" | "longitude" | "accuracy">,
): DepartureLocationOption {
  const { latitude, longitude, accuracy } = coords;
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  )
    throw new Error(
      "Не удалось получить корректные координаты. Попробуйте ещё раз или выберите город вручную.",
    );
  if (!isInsideCrimeaSearchArea(latitude, longitude))
    throw new Error(
      "Определённая точка вне области поиска Крыма. Выберите город или посёлок вручную.",
    );
  const distance =
    accuracy >= 1000
      ? (accuracy / 1000).toLocaleString("ru", { maximumFractionDigits: 1 }) +
        " км"
      : Math.max(1, Math.round(accuracy)).toLocaleString("ru") + " м";
  const context =
    "Точность: около " + distance + ". Можно выбрать город вручную.";
  return {
    id: currentLocationId,
    label: currentLocationLabel,
    context,
    value: departureLocationSchema.parse({
      id: currentLocationId,
      name: currentLocationLabel,
      context,
      latitude,
      longitude,
    }),
  };
}

export function currentLocationError(code: number): string {
  if (code === 1)
    return "Доступ к геопозиции запрещён. Разрешите его в настройках браузера или выберите город вручную.";
  if (code === 3)
    return "Не удалось определить местоположение вовремя. Повторите попытку или выберите город вручную.";
  return "Не удалось определить местоположение. Проверьте геолокацию на устройстве или выберите город вручную.";
}
