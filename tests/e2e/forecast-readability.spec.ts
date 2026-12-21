import { expect, test } from "@playwright/test";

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
      if (width === 428 && path === "/cities/simferopol") {
        await timeline.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath("forecast-readability.png") });
      }
      // Stress the layout with wider values without depending on live weather.
      if (width <= 900) await cards.first().evaluate(card => {
        card.querySelectorAll("dd").forEach(el => { el.textContent = "100%"; });
        const wind = card.querySelector("div[aria-label][title]")!;
        wind.querySelector("strong")!.textContent = "100.0 м/с";
        wind.querySelector(":scope > small")!.textContent = "Порывы 100.0 м/с";
      });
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
          if (el.scrollWidth > el.clientWidth + 1) failures.push(index + ": clipped text " + el.textContent);
          if (box.left < bounds.left - 1 || box.right > bounds.right + 1) failures.push(index + ": text outside card " + el.textContent);
        });
        const amount = card.querySelector("small[title]");
        const temperature = card.querySelector("strong")!;
        if (amount && amount.getBoundingClientRect().bottom > temperature.getBoundingClientRect().top + 1) failures.push(index + ": precipitation overlaps temperature");
        return failures;
      }));
      expect(issues).toEqual([]);
      expect(await timeline.locator("header p").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
