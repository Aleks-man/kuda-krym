import { expect, test } from "@playwright/test";
import { prepareForecastCalendar } from "./support/forecast-calendar";

for (const width of [320, 428, 768, 1280]) {
  for (const path of ["/beaches/popovka", "/coast/yalta", "/cities/simferopol"]) {
    test(path + " synchronizes the visible date strip and keeps sun times contained at " + width + "px", async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      const calendar = await prepareForecastCalendar(page);
      await page.goto(path);
      const timeline = page.locator("#forecast-days-timeline");
      const date = timeline.getByRole("status", { name: "Просматриваемый день" });
      const sun = timeline.locator('[aria-label="Восход и закат солнца"]');
      const scroller = timeline.locator('[tabindex="0"]');
      const picker = page.getByRole("combobox", { name: "День прогноза" });
      await expect(date).toHaveText(calendar[0]!);
      const firstDate = await date.locator("time").getAttribute("datetime");
      const dateBox = (await date.boundingBox())!;
      const sunBox = (await sun.boundingBox())!;
      expect(Math.abs(dateBox.height - sunBox.height)).toBeLessThanOrEqual(1);
      expect(Math.abs(dateBox.y - sunBox.y - sunBox.height)).toBeLessThanOrEqual(1);
      expect(await date.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await sun.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (const label of await sun.locator("small").all()) {
        expect(await label.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
      }
      for (const time of await sun.locator("time").all()) {
        expect(await time.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
      }
      await picker.click();
      await page.getByRole("option").nth(2).click();
      await expect(date).toHaveText(calendar[2]!);
      const chosenDate = await date.locator("time").getAttribute("datetime");
      await expect.poll(() => scroller.evaluate(el => {
        const x = el.scrollLeft + Math.min(80, el.clientWidth / 3);
        return Array.from(el.querySelectorAll<HTMLElement>("[data-date]")).find(card => card.offsetLeft + card.offsetWidth > x)?.dataset.date;
      })).toBe(chosenDate);
      // Scroll back directly, without using the date picker.
      await scroller.evaluate(el => { el.scrollTo({ left: 0, behavior: "instant" }); });
      await expect(date).toHaveText(calendar[0]!);
      await expect(date.locator("time")).toHaveAttribute("datetime", firstDate!);
      await expect(picker).toContainText(calendar[0]!);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 428 && path === "/cities/simferopol") {
        await timeline.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath("forecast-date-strip.png") });
      }
    });
  }
}
