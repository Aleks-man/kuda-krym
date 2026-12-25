import { expect, test } from "@playwright/test";

for (const width of [320, 428, 768, 1280]) {
  for (const path of ["/beaches/popovka", "/coast/yalta", "/cities/simferopol"]) {
    test(path + " shows today's daily range without overflow at " + width + "px", async ({ page }) => {
      await page.setViewportSize({ width, height: 926 });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      await page.goto(path);
      const current = page.getByRole("region", { name: "Погода сейчас", exact: true });
      const range = current.locator('[aria-label="Температура сегодня"]');
      await expect(range).toHaveText("Сегодня: мин. −4° · макс. +19°");
      await expect(current.getByRole("group", { name: "Температура воздуха" }).locator("strong")).toHaveText("21°");
      expect(await range.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const picker = page.getByRole("group", { name: "День прогноза", exact: true });
      await expect(picker.getByRole("button").first().locator("[title*=максимальная]")).toHaveText("−4°+19°");
      await picker.getByRole("button").nth(1).click();
      await expect(range).toHaveText("Сегодня: мин. −4° · макс. +19°");
    });
  }
}
