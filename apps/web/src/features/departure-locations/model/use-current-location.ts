import { useEffect, useRef, useState } from "react";

import { reverseDepartureLocation } from "../api/reverse-departure-location";
import {
  createCurrentLocation,
  currentLocationError,
} from "./current-location";
import type { DepartureLocationOption } from "./departure-location-option";

export function useCurrentLocation() {
  const requestId = useRef(0);
  const lookup = useRef<AbortController | null>(null);
  const [state, setState] = useState({
    loading: false,
    error: null as string | null,
  });
  useEffect(
    () => () => {
      requestId.current++;
      lookup.current?.abort();
    },
    [],
  );
  function cancel() {
    requestId.current++;
    lookup.current?.abort();
    setState({ loading: false, error: null });
  }
  function locate(onSelect: (option: DepartureLocationOption) => void) {
    lookup.current?.abort();
    const id = ++requestId.current;
    function fail(message: string) {
      if (id === requestId.current)
        setState({ loading: false, error: message });
    }
    if (!window.isSecureContext) {
      fail("Местоположение доступно только по HTTPS. Выберите город вручную.");
      return;
    }
    if (!navigator.geolocation) {
      fail(
        "Браузер не поддерживает определение местоположения. Выберите город вручную.",
      );
      return;
    }
    setState({ loading: true, error: null });
    try {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          if (id !== requestId.current) return;
          let option: DepartureLocationOption;
          try {
            option = createCurrentLocation(position.coords);
          } catch (error) {
            fail(
              error instanceof Error ? error.message : currentLocationError(2),
            );
            return;
          }
          const controller = new AbortController();
          lookup.current = controller;
          const timeout = setTimeout(() => controller.abort(), 5000);
          try {
            const name = await reverseDepartureLocation(
              position.coords.latitude,
              position.coords.longitude,
              controller.signal,
            );
            if (name && typeof option.value !== "string")
              option = {
                ...option,
                label: name,
                value: { ...option.value, name },
              };
          } catch {
            // Coordinates remain usable when the settlement name is unavailable.
          } finally {
            clearTimeout(timeout);
          }
          if (id !== requestId.current) return;
          setState({ loading: false, error: null });
          onSelect(option);
        },
        (error) => fail(currentLocationError(error.code)),
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
      );
    } catch {
      fail(currentLocationError(2));
    }
  }
  return { ...state, locate, cancel };
}
