import type { DepartureLocation } from "@kuda-krym/contracts";

export interface DepartureLocationProvider {
  reverse?(latitude: number, longitude: number): Promise<string | null>;
  search(query: string): Promise<readonly DepartureLocation[]>;
}
