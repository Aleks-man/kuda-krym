import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { expectPageAccessible } from "./support/expect-page-accessible";

for (const width of [320, 428, 768, 1280]) {
  for (const path of ["/coast/yalta", "/beaches/popovka", "/cities/simferopol"]) {
    test(path + " keeps conditions compact and hourly forecast before confidence at " + width + "px", async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 926 });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      await page.goto(path);
      const current = page.getByRole("region", { name: "Погода сейчас", exact: true });
      const scores = page.getByRole("region", { name: "Оценка текущих условий", exact: true });
      const timeline = page.locator('section[aria-labelledby="forecast-timeline-title"]');
      const confidence = page.locator('section[aria-labelledby="confidence-title"]');
      await expect(timeline.locator("article").first()).toBeVisible();
      const currentBox = (await current.boundingBox())!;
      const timelineBox = (await timeline.boundingBox())!;
      const confidenceBox = (await confidence.boundingBox())!;
      expect(timelineBox.y).toBeGreaterThanOrEqual(currentBox.y + currentBox.height);
      expect(confidenceBox.y).toBeGreaterThanOrEqual(timelineBox.y + timelineBox.height);

      if (path.startsWith("/cities/")) {
        await expect(scores).toHaveCount(0);
      } else {
        await expect(scores.locator("article")).toHaveCount(2);
        await expect(scores.locator("details")).toHaveCount(0);
        for (const article of await scores.locator("article").all()) {
          await expect(article.locator("p").last()).toBeVisible();
          await expect(article.locator("p").last()).not.toBeEmpty();
        }
        const closedBox = (await scores.boundingBox())!;
        expect(closedBox.height).toBeLessThanOrEqual(330);
        expect(closedBox.y + closedBox.height).toBeLessThanOrEqual(timelineBox.y);

        if (width === 428 && path === "/coast/yalta" && testInfo.project.name === "chromium") {
          await page.screenshot({ path: "test-results/compact-forecast-428.png", fullPage: true });
          const styles = await page.locator('link[rel="stylesheet"]').evaluateAll(async links => {
            return (await Promise.all(links.map(async link => (await fetch((link as HTMLLinkElement).href)).text()))).join("\n");
          });
          const markup = await scores.evaluate(element => element.outerHTML);
          await writeFile("test-results/compact-forecast-scores.html", '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Компактные оценки условий</title><style>' + styles + 'body{background:#edf7f3!important}.preview{max-width:900px;margin:32px auto;padding:0 16px}.note{font-size:14px;line-height:1.6}</style><main class="preview"><p class="note">Пример оформления с тестовыми данными. Причины оценок показаны сразу под каждой оценкой. В прогнозе этот блок находится сразу перед почасовой лентой.</p>' + markup + '</main></html>');
        }

        if (width === 320 && path === "/coast/yalta") await expectPageAccessible(page);

        // The widest badge and long statuses must still fit without smaller text.
        await scores.locator("article").evaluateAll(articles => articles.forEach((article, index) => {
          article.querySelector("strong")!.textContent = "100/100";
          article.querySelectorAll("p")[1]!.textContent = index === 0 ? "Недостаточно данных" : "Некомфортные условия";
        }));
        const clipping = await scores.locator("article").evaluateAll(articles => articles.flatMap(article => {
          const bounds = article.getBoundingClientRect();
          return Array.from(article.querySelectorAll("p, strong"), element => {
            const box = element.getBoundingClientRect();
            return element.scrollWidth > element.clientWidth + 1 || box.left < bounds.left - 1 || box.right > bounds.right + 1;
          }).filter(Boolean);
        }));
        expect(clipping).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
