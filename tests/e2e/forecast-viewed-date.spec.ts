import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { expectPageAccessible } from "./support/expect-page-accessible";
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
      const picker = page.getByRole("group", { name: "День прогноза", exact: true });
      await expect(date).toHaveText(calendar[0]!);
      await expect(picker.getByRole("button")).toHaveCount(calendar.length);
      await expect(picker.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
      await expect(picker.getByRole("button").first().getByRole("img")).toBeVisible();
      await expect(picker.getByRole("button").first()).toHaveAccessibleDescription(/мин\..*макс\./);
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
      const lastDay = picker.getByRole("button").last();
      await lastDay.click();
      await expect(lastDay).toHaveAttribute("aria-pressed", "true");
      await expect(date).toHaveText(calendar.at(-1)!);
      await expect.poll(async () => {
        const stripBox = (await picker.boundingBox())!;
        const buttonBox = (await lastDay.boundingBox())!;
        return buttonBox.x >= stripBox.x - 1 && buttonBox.x + buttonBox.width <= stripBox.x + stripBox.width + 1;
      }).toBe(true);
      const chosenDate = await date.locator("time").getAttribute("datetime");
      await expect.poll(() => scroller.evaluate(el => {
        const x = el.scrollLeft + Math.min(80, el.clientWidth / 3);
        return Array.from(el.querySelectorAll<HTMLElement>("[data-date]")).find(card => card.offsetLeft + card.offsetWidth > x)?.dataset.date;
      })).toBe(chosenDate);
      // Scroll back directly, without using the date picker.
      await scroller.evaluate(el => { el.scrollTo({ left: 0, behavior: "instant" }); });
      await expect(date).toHaveText(calendar[0]!);
      await expect(date.locator("time")).toHaveAttribute("datetime", firstDate!);
      await expect(picker.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
      // Keyboard activation must select the day without moving the whole page sideways.
      await picker.getByRole("button").nth(1).focus();
      await page.keyboard.press("Enter");
      await expect(picker.getByRole("button").nth(1)).toHaveAttribute("aria-pressed", "true");
      await expect(date).toHaveText(calendar[1]!);
      await picker.getByRole("button").first().click();
      await expect(date).toHaveText(calendar[0]!);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 428 && path === "/coast/yalta" && testInfo.project.name === "chromium") {
        await expectPageAccessible(page);
        const section = page.locator('section[aria-labelledby="forecast-timeline-title"]');
        await section.screenshot({ path: "test-results/forecast-day-strip-mobile.png" });
        const css = await page.locator('link[rel="stylesheet"]').evaluateAll(async links => (await Promise.all(links.map(async link => (await fetch((link as HTMLLinkElement).href)).text()))).join("\n"));
        await writeFile("test-results/forecast-day-strip-markup.html", '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + 'body{background:#edf7f3!important}main{max-width:1000px;margin:20px auto;padding:0 12px}</style><main>' + await section.evaluate(el => el.outerHTML) + '</main></html>');
      }
      if (width === 1280 && path === "/coast/yalta" && testInfo.project.name === "chromium") {
        await page.locator('section[aria-labelledby="forecast-timeline-title"]').screenshot({ path: "test-results/forecast-day-strip-desktop.png" });
      }
      if (width === 428 && path === "/cities/simferopol") {
        await timeline.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath("forecast-date-strip.png") });
      }
    });
  }
}
