import { expect, test } from "@playwright/test";

for (const width of [320, 428, 1280]) {
  test("beach time shows its explanation and follows the selected day at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 926 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/coast/yalta");
    const note = page.getByRole("complementary", { name: "Лучшее время для пляжа" });
    await expect(note).toBeVisible();
    await expect(note.locator("p").last()).not.toBeEmpty();
    const checkHighlightedHours = async () => {
      if (await note.getAttribute("data-available") === "true") {
        const range = (await note.locator("p").nth(1).textContent())!;
        expect(range).toMatch(/^\d{2}:\d{2}–\d{2}:\d{2}$/);
        const selected = await page.locator('input[name="forecastDate"]').inputValue();
        const cards = page.locator('article[data-best-time="true"][data-date="' + selected + '"]');
        expect(await cards.count()).toBeGreaterThan(0);
        const [start, end] = range.split("–");
        for (const card of await cards.all()) {
          const time = (await card.locator("time").textContent())!;
          expect(time >= start! && time < end!).toBe(true);
          expect(await card.evaluate(el => getComputedStyle(el).boxShadow)).not.toBe("none");
        }
      } else {
        await expect(note).toContainText("Подходящего времени пока нет");
      }
    };
    await checkHighlightedHours();
    const days = page.getByRole("group", { name: "День прогноза", exact: true });
    await days.getByRole("button").nth(1).click();
    await expect(days.getByRole("button").nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(note).toBeVisible();
    await checkHighlightedHours();
    expect(await note.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("does not offer beach times on an inland city forecast", async ({ page }) => {
  await page.goto("/cities/simferopol");
  await expect(page.locator("#forecast-days-timeline article").first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Лучшее время для пляжа" })).toHaveCount(0);
  await expect(page.locator('[data-best-time="true"]')).toHaveCount(0);
});
