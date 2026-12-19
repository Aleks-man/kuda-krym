import { expect, test } from "@playwright/test";

for (const width of [320, 1280]) {
  for (const path of ["/beaches/popovka", "/coast/yalta", "/cities/simferopol"]) {
    test(path + " displays provider precipitation types and units at " + width + "px", async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      await page.goto(path);
      const timeline = page.locator("#forecast-days-timeline");
      const cards = timeline.getByRole("article");
      const snow = cards.filter({ has: page.locator('[data-weather="snow"]') });
      await expect(snow).toHaveCount(2);
      await snow.first().scrollIntoViewIfNeeded();
      await expect(snow.first().getByRole("img", { name: "Снег", exact: true })).toBeVisible();
      await expect(snow.first().locator('[data-precipitation="snow"]')).toBeVisible();
      await expect(snow.first().locator('[data-precipitation="rain"]')).toHaveCount(0);
      await expect(snow.first().getByText("2.0 мм осадков", { exact: false })).toBeVisible();
      await expect(snow.first().getByText("1.4 см снега", { exact: true })).toBeVisible();
      await snow.nth(1).scrollIntoViewIfNeeded();
      await expect(snow.nth(1).getByText("2°", { exact: true })).toBeVisible();
      const mixed = cards.filter({ has: page.locator('[data-weather="sleet"]') });
      await mixed.scrollIntoViewIfNeeded();
      await expect(mixed.getByRole("img", { name: "Дождь со снегом", exact: true })).toBeVisible();
      await expect(mixed.locator('[data-precipitation="snow"]')).toBeVisible();
      await expect(mixed.locator('[data-precipitation="rain"]')).toBeVisible();
      await expect(mixed.getByText("0.7 см снега", { exact: true })).toBeVisible();
      const freezing = cards.filter({ has: page.locator('[data-weather="freezing-rain"]') });
      await freezing.scrollIntoViewIfNeeded();
      await expect(freezing.getByRole("img", { name: "Замерзающий дождь", exact: true })).toBeVisible();
      await expect(freezing.locator('[data-precipitation="snow"]')).toHaveCount(0);
      const rain = cards.filter({ has: page.locator('[data-weather="rain"]') });
      await rain.scrollIntoViewIfNeeded();
      await expect(rain.getByText("-3°", { exact: true })).toBeVisible();
      await expect(rain.getByRole("img", { name: "Небольшой дождь", exact: true })).toBeVisible();
      await expect(timeline.getByText("Вероятность дождя", { exact: true })).toHaveCount(0);
      await expect(rain.locator("dl")).toContainText("Осадки");
      const unknown = cards.filter({ has: page.locator('[data-weather="precipitation"]') });
      await unknown.scrollIntoViewIfNeeded();
      await expect(unknown.getByRole("img", { name: "Осадки", exact: true })).toBeVisible();
      await expect(unknown.locator("[data-precipitation]")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const symbols = await cards.locator('[role="img"]').evaluateAll(elements => elements.map(el => {
        const box = el.getBoundingClientRect();
        const card = el.closest("article")!.getBoundingClientRect();
        return box.right <= card.right + 1;
      }));
      expect(symbols.every(Boolean)).toBe(true);
    });
  }
}
