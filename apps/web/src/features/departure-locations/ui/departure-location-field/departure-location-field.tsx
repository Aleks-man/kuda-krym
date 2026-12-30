"use client";

import { useMemo, useState } from "react";
import { LocationSearchField } from "@/shared/ui/location-search-field/location-search-field";
import {
  getPopularDepartureLocations,
  mergeDepartureLocationOptions,
  serializeDepartureLocation,
  type DepartureLocationOption,
} from "../../model/departure-location-option";
import { useDepartureLocationSearch } from "../../model/use-departure-location-search";

const initialOption = getPopularDepartureLocations("Симферополь")[0];
type FieldValue = { query: string; selected: DepartureLocationOption | null };

export function DepartureLocationField({
  value,
  onChange,
  preserveSelectionOnFocus = false,
}: {
  value?: FieldValue;
  onChange?: (value: FieldValue) => void;
  preserveSelectionOnFocus?: boolean;
} = {}) {
  const [internalValue, setInternalValue] = useState<FieldValue>({
    query: initialOption?.label ?? "",
    selected: initialOption ?? null,
  });
  const current = value ?? internalValue;
  const search = useDepartureLocationSearch(current.query);
  const options = useMemo(
    () =>
      mergeDepartureLocationOptions(
        getPopularDepartureLocations(current.query),
        search.locations,
      ),
    [current.query, search.locations],
  );
  function update(next: FieldValue) {
    setInternalValue(next);
    onChange?.(next);
  }
  return (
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
      options={options}
      status={search.status}
      clearOnFirstFocus={!preserveSelectionOnFocus}
      onQueryChange={(query) => update({ query, selected: null })}
      onSelect={(option) => {
        const selected = options.find((item) => item.id === option.id);
        if (selected) update({ query: selected.label, selected });
      }}
    />
  );
}
