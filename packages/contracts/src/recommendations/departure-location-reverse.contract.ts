import { z } from "zod";
import { isInsideCrimeaSearchArea } from "./crimea-search-area.js";

export const departureLocationReverseQuerySchema = z
  .object({
    latitude: z.coerce.number().finite(),
    longitude: z.coerce.number().finite(),
  })
  .refine(
    ({ latitude, longitude }) => isInsideCrimeaSearchArea(latitude, longitude),
    {
      message: "Точка вне области поиска Крыма",
    },
  );
export const departureLocationReverseResponseSchema = z.object({
  data: z.object({ name: z.string().trim().min(1).max(200).nullable() }),
});
