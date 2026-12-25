import { expect, test } from "@playwright/test";
import { prepareForecastCalendar } from "./support/forecast-calendar";

test("shows a seven-day coastal forecast from all configured sources", async ({
  page,
}) => {
  const expectedDays = await prepareForecastCalendar(page);
  await page.goto("/coast/yalta");

  const forecast = page.locator('section[aria-labelledby="forecast-title"]');
  await expect(
    forecast.getByRole("heading", {
      level: 2,
      name: "Прогноз на ближайшие часы",
    }),
  ).toBeVisible();
  await expect(forecast.getByText("Ялта", { exact: true }).first()).toBeVisible();
  await expect(forecast.getByText(/^Обновлено /).first()).toBeVisible();
  await expect(forecast.getByText("25 °C", { exact: true }).first()).toBeVisible();
  await expect(forecast.getByText("0.3 м", { exact: true }).first()).toBeVisible();
  await expect(forecast.getByText("3.2 м/с", { exact: true }).first()).toBeVisible();

  await expect(
    forecast.getByRole("heading", { level: 3, name: "Прогноз на неделю" }),
  ).toBeVisible();
  const days = forecast.getByRole("group", { name: "День прогноза", exact: true }).getByRole("button");
  await expect(days).toHaveCount(expectedDays.length);
  for (const [index, label] of expectedDays.entries()) await expect(days.nth(index)).toHaveAttribute("aria-label", label);
  await expect(forecast.locator("#forecast-days-timeline")).toBeVisible();

  await expect(
    forecast.getByRole("progressbar", { name: "Надёжность прогноза" }),
  ).toBeVisible();
});
