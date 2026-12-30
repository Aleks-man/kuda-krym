import {
  hasSeaConditions,
  pickSeaConditions,
  type SeaConditions,
} from "@kuda-krym/contracts";
export function getActiveSeaConditions(
  value: SeaConditions,
  enabled?: boolean,
): SeaConditions {
  return (enabled ?? hasSeaConditions(value)) ? pickSeaConditions(value) : {};
}
