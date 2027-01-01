"use client";

import { useMemo, useState } from "react";
import {
  currentLocationId,
  currentLocationLabel,
} from "../../model/current-location";
import { useCurrentLocation } from "../../model/use-current-location";
import styles from "./departure-location-field.module.css";
import { LocationSearchField } from "@/shared/ui/location-search-field/location-search-field";
import {
  getPopularDepartureLocations,
  mergeDepartureLocationOptions,
  serializeDepartureLocation,
  type DepartureLocationOption,
} from "../../model/departure-location-option";
import { useDepartureLocationSearch } from "../../model/use-departure-location-search";

const locationActionId = "current-location-action";

type FieldValue = { query: string; selected: DepartureLocationOption | null };

export function DepartureLocationField({
  value,
  onChange,
}: {
  value?: FieldValue;
  onChange?: (value: FieldValue) => void;
} = {}) {
  const [internalValue, setInternalValue] = useState<FieldValue>({
    query: "",
    selected: null,
  });
  const current = value ?? internalValue;
  const location = useCurrentLocation();
  const isCurrentLocation = current.selected?.id === currentLocationId;
  const searchQuery = isCurrentLocation ? "" : current.query;
  const search = useDepartureLocationSearch(searchQuery);
  const options = useMemo(
    () =>
      mergeDepartureLocationOptions(
        getPopularDepartureLocations(searchQuery),
        search.locations,
      ),
    [searchQuery, search.locations],
  );
  const showLocationAction =
    current.query.trim() === "" || current.selected !== null;
  const locationAction = {
    id: locationActionId,
    label: location.loading ? "Отменить определение" : currentLocationLabel,
    context: location.loading
      ? "Можно выбрать город вручную"
      : "Определить точку отправления",
  };
  function commit(next: FieldValue) {
    setInternalValue(next);
    onChange?.(next);
  }
  function update(next: FieldValue) {
    location.cancel();
    commit(next);
  }
  const message =
    location.error ??
    (location.loading
      ? "Определяем местоположение. Можно ввести город вручную."
      : isCurrentLocation
        ? current.selected?.context
        : null);
  return (
    <div className={styles.field}>
      <LocationSearchField
        label="Откуда выезжаем"
        placeholder="Введите город или посёлок"
        name="origin"
        query={current.query}
        selectedValue={
          current.selected
            ? serializeDepartureLocation(current.selected.value)
            : ""
        }
        options={showLocationAction ? [locationAction, ...options] : options}
        status={search.status}
        onQueryChange={(query) => update({ query, selected: null })}
        onSelect={(option) => {
          if (option.id === locationActionId) {
            if (location.loading) location.cancel();
            else
              location.locate((point) =>
                commit({ query: point.label, selected: point }),
              );
            return;
          }
          const selected = options.find((item) => item.id === option.id);
          if (selected) update({ query: selected.label, selected });
        }}
      />
      <p
        className={styles.message}
        role="status"
        data-error={Boolean(location.error)}
      >
        {message}
      </p>
    </div>
  );
}
