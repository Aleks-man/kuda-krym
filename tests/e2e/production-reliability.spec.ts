import { expect, test } from "@playwright/test";
import { validateForecastMarkup } from "../../scripts/release/uptime-check.mjs";

for (const width of [320, 428, 1280]) {
  for (const path of ["/coast/yalta", "/beaches/popovka", "/cities/simferopol"]) {
    test(path + " explains confidence and exposes rendered source health at " + width + "px", async ({ page }) => {
      await page.setViewportSize({ width, height: 926 });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      const response = await page.goto(path);
      expect(response?.ok()).toBe(true);
      expect(validateForecastMarkup(await response!.text(), { marine: !path.startsWith("/cities/") })).toBeNull();
      const explanation = page.locator("details").filter({ has: page.getByText("Как понимать оценку", { exact: true }) });
      await expect(explanation).not.toHaveAttribute("open");
      await explanation.locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(explanation).toHaveAttribute("open", "");
      await expect(explanation.getByText(/Это расчётный индекс качества данных/)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
