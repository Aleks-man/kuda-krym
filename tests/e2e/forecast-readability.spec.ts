import { expect, test } from "@playwright/test";
import { copyFile, writeFile } from "node:fs/promises";
import { applyForecastLayoutStress } from "./support/forecast-layout-stress";

for (const width of [320, 428, 768, 1280]) {
  for (const path of ["/beaches/popovka", "/coast/yalta", "/cities/simferopol"]) {
    test(path + " keeps forecast text readable and contained at " + width + "px", async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 926 });
      await page.route("https://api-maps.yandex.ru/**", route => route.abort());
      await page.goto(path);
      const timeline = page.locator("#forecast-days-timeline");
      const cards = timeline.getByRole("article");
      await expect(cards.first()).toBeVisible();
      if (width <= 900) {
        expect(await cards.first().locator("dt").first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
        expect(await cards.first().locator("dd").first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(13);
      }
      await applyForecastLayoutStress(cards);
      await expect(cards.first().locator("small[title]")).toHaveText("123.4 мм осадков123.4 см снега");
      if ((width === 428 || width === 320) && path === "/coast/yalta" && testInfo.project.name === "chromium") {
        const screenshot = testInfo.outputPath("forecast-maximum-information.png");
        await timeline.screenshot({ path: screenshot });
        await copyFile(screenshot, "test-results/forecast-maximum-information-" + width + ".png");
        if (width === 428) {
          const styles = await page.locator('link[rel="stylesheet"]').evaluateAll(async links => {
            const css = await Promise.all(links.map(async link => (await fetch((link as HTMLLinkElement).href)).text()));
            return css.join("\n");
          });
          const html = await timeline.evaluate(el => {
            const preview = el.cloneNode(true) as HTMLElement;
            preview.querySelector("footer")?.remove();
            return preview.outerHTML;
          });
          await writeFile("test-results/forecast-maximum-information.html", '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Проверка плотного прогноза</title><style>' + styles + '\n.preview{width:min(calc(100% - 24px),1180px);margin:24px auto}.preview-note{font-size:14px;line-height:1.5;margin:0 0 16px}</style><main class="preview"><p class="preview-note">Нагрузочный пример: вымышленные значения для проверки вёрстки. Прогноз можно прокручивать по горизонтали.</p>' + html + '</main></html>');
        }
      }
      const issues = await cards.evaluateAll(elements => elements.flatMap((card, index) => {
        const failures: string[] = [];
        const bounds = card.getBoundingClientRect();
        if (card.scrollWidth > card.clientWidth + 1) failures.push(index + ": overflowing card");
        card.querySelectorAll("dl > div").forEach(row => {
          const label = row.querySelector("dt")!.getBoundingClientRect();
          const value = row.querySelector("dd")!.getBoundingClientRect();
          if (label.right > value.left + 1) failures.push(index + ": overlapping metric");
        });
        card.querySelectorAll("strong, small, dd").forEach(el => {
          const style = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          if (style.display === "none" || !box.width) return;
          // Visible font ink can extend beyond a tight line box without being clipped.
          if (["hidden", "clip"].includes(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
            failures.push(index + ": clipped text vertically " + el.textContent);
          }
          if (el.scrollWidth > el.clientWidth + 1) failures.push(index + ": clipped text " + el.textContent);
          if (box.left < bounds.left - 1 || box.right > bounds.right + 1) failures.push(index + ": text outside card " + el.textContent);
        });
        if (innerWidth <= 600) {
          const label = card.querySelector('[role="img"] + small')!;
          const icon = card.querySelector('[role="img"]')!;
          const time = card.querySelector("time")!;
          const temperature = card.querySelector("strong")!;
          const labelBox = label.getBoundingClientRect();
          const headerBottom = Math.max(icon.getBoundingClientRect().bottom, time.getBoundingClientRect().bottom);
          if (labelBox.top - headerBottom > 8) failures.push(index + ": unused space above conditions");
          if (labelBox.bottom > temperature.getBoundingClientRect().top) failures.push(index + ": conditions overlap temperature");
        }
        const icon = card.querySelector('[role="img"]')!;
        const svg = icon.querySelector("svg")!;
        const box = svg.getBBox();
        if (svg.getAttribute("viewBox") !== "0 0 48 44" || box.x < -1 || box.y < -1 || box.x + box.width > 49 || box.y + box.height > 45) {
          failures.push(index + ": inconsistent or overflowing weather icon");
        }
        const amount = card.querySelector("small[title]");
        const temperature = card.querySelector("strong")!;
        if (amount) {
          const bounds = amount.getBoundingClientRect();
          for (const node of Array.from(amount.childNodes)) {
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const text of Array.from(range.getClientRects())) {
              if (text.top < bounds.top - 2 || text.bottom > bounds.bottom + 2 || text.left < bounds.left - 1 || text.right > bounds.right + 1) {
                failures.push(index + ": precipitation text outside its badge");
              }
            }
          }
        }
        if (amount && amount.getBoundingClientRect().bottom > temperature.getBoundingClientRect().top + 1) failures.push(index + ": precipitation overlaps temperature");
        return failures;
      }));
      const alignment = await cards.evaluateAll(elements => {
        const positions = elements.map(card => [
          card.querySelector("time")!.getBoundingClientRect().top,
          card.querySelector('[role="img"]')!.getBoundingClientRect().top,
          card.querySelector('[role="img"] + small')!.getBoundingClientRect().top,
          card.querySelector("strong")!.getBoundingClientRect().top,
          ...Array.from(card.querySelectorAll("dl > div"), row => row.getBoundingClientRect().top),
          card.querySelector("div[aria-label][title]")!.getBoundingClientRect().top,
        ]);
        return positions[0]!.map((_, index) => {
          const values = positions.map(p => p[index]!);
          return Math.max(...values) - Math.min(...values);
        });
      });
      expect(alignment.every(difference => difference <= 1)).toBe(true);
      expect(issues).toEqual([]);
      expect(await timeline.locator("header p").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
