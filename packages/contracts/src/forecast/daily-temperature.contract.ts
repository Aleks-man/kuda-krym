import { z } from "zod";

/** Calendar day in Europe/Moscow, independent of hourly UTC timestamps. */
export const dailyTemperatureSchema = z.object({
  date: z.iso.date(),
  minimumCelsius: z.number(),
  maximumCelsius: z.number(),
}).refine(value => value.minimumCelsius <= value.maximumCelsius, {
  message: "Daily minimum must not exceed maximum",
});

export type DailyTemperature = z.infer<typeof dailyTemperatureSchema>;
