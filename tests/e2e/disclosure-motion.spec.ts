import { expect, test, type Locator } from "@playwright/test";
import { expectPageAccessible } from "./support/expect-page-accessible";

async function finish(details: Locator) {
  await details.evaluate(element => element.getAnimations({ subtree: true }).forEach(animation => animation.finish()));
  await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBe(0);
}

for (const width of [320, 428, 1280]) {
  test("disclosures animate both directions and reverse without jumps at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 926 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Freeze the real browser animation at creation to inspect intermediate frames deterministically.
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        const animation = animate.call(this, keyframes, options);
        if (this.matches("details, details > div")) { animation.pause(); animation.currentTime = 0; }
        return animation;
      };
    });
    await page.goto("/cities/simferopol");
    const summary = page.getByText("Как понимать оценку", { exact: true });
    const details = summary.locator("..");
    const collapsed = (await details.boundingBox())!.height;
    await summary.click();
    await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBe(1);
    await details.evaluate(element => element.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 120; }));
    const openingHeight = (await details.boundingBox())!.height;
    expect(openingHeight).toBeGreaterThan(collapsed);
    await finish(details);
    const expanded = (await details.boundingBox())!.height;
    expect(expanded).toBeGreaterThan(openingHeight);
    await expect(details.getByText(/Это расчётный индекс качества данных/)).toBeVisible();

    await summary.click();
    await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBe(1);
    // Native open remains until the visual closing finishes.
    await expect(details).toHaveAttribute("open", "");
    await details.evaluate(element => element.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 120; }));
    const closingHeight = (await details.boundingBox())!.height;
    expect(closingHeight).toBeGreaterThan(collapsed);
    expect(closingHeight).toBeLessThan(expanded);

    // Reverse the partially closed animation, preserving its current height.
    await summary.click();
    expect(Math.abs((await details.boundingBox())!.height - closingHeight)).toBeLessThan(2);
    await finish(details);
    await expect(details).toHaveAttribute("open", "");
    expect((await details.boundingBox())!.height).toBeCloseTo(expanded, 0);
    await summary.focus();
    await page.keyboard.press("Enter");
    await finish(details);
    await expect(details).not.toHaveAttribute("open");
    expect((await details.boundingBox())!.height).toBeCloseTo(collapsed, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 428) await expectPageAccessible(page);
  });
}

for (const label of ["Населённый пункт", "Откуда выезжаем", "Максимум в дороге", "Дата поездки"]) {
  test(label + " fades in and out while preserving keyboard dismissal", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/api/departure-locations?**", route => route.fulfill({ json: { data: [] } }));
    await page.goto("/");
    const trigger = page.getByRole("combobox", { name: label, exact: true });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const id = await trigger.getAttribute("aria-controls");
    const dropdown = page.locator('[id="' + id + '"]');
    await expect(dropdown).toBeVisible();
    await dropdown.evaluate(element => element.getAnimations().forEach(animation => animation.finish()));
    // Observe the actual CSS exit transition before browser scheduling can finish it.
    await dropdown.evaluate(element => {
      getComputedStyle(element).opacity;
      const observer = new MutationObserver(() => {
        if (element.getAttribute("aria-hidden") !== "true") return;
        element.getAnimations().forEach(animation => animation.pause());
        observer.disconnect();
      });
      observer.observe(element, { attributes: true, attributeFilter: ["class"] });
    });
    await trigger.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(dropdown).toHaveAttribute("inert", "");
    const closing = await dropdown.evaluate(element => ({ animations: element.getAnimations().length, pointerEvents: getComputedStyle(element).pointerEvents }));
    expect(closing.animations).toBeGreaterThan(0);
    expect(closing.pointerEvents).toBe("none");
    await dropdown.evaluate(element => element.getAnimations().forEach(animation => animation.finish()));
    await expect(dropdown).toBeHidden();
    await trigger.click();
    await expect(dropdown).toBeVisible();
    await page.getByRole("heading").first().click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
}

test("reduced motion closes disclosures immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cities/simferopol");
  const summary = page.getByText("Как понимать оценку", { exact: true });
  const details = summary.locator("..");
  await summary.click();
  await expect(details).toHaveAttribute("open", "");
  expect(await details.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await summary.click();
  await expect(details).not.toHaveAttribute("open");
});

test("native disclosure works before JavaScript loads", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + "/cities/simferopol");
    const summary = page.getByText("Как понимать оценку", { exact: true });
    const details = summary.locator("..");
    await summary.click();
    await expect(details.getByText(/Это расчётный индекс качества данных/)).toBeVisible();
    await summary.click();
    await expect(details).not.toHaveAttribute("open");
  } finally { await context.close(); }
});
