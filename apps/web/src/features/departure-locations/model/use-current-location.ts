import { useEffect, useRef, useState } from "react";
import {
  createCurrentLocation,
  currentLocationError,
} from "./current-location";
import type { DepartureLocationOption } from "./departure-location-option";

export function useCurrentLocation() {
  const requestId = useRef(0);
  const [state, setState] = useState({
    loading: false,
    error: null as string | null,
  });
  useEffect(
    () => () => {
      requestId.current++;
    },
    [],
  );
  function cancel() {
    requestId.current++;
    setState({ loading: false, error: null });
  }
  function locate(onSelect: (option: DepartureLocationOption) => void) {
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
        (position) => {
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
