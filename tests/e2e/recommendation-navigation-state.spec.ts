import { expect, test, type Page } from "@playwright/test";
import { recommendationResponseFixture, recommendationContextForRequest } from "./fixtures/recommendation-response";

test.beforeEach(async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
});

async function expectForecastDateInView(page: Page, date: string) {
  const scroller = page.locator('[aria-label="Почасовой прогноз: прокрутка по времени"]');
  await expect(scroller.locator(`[data-date="${date}"]`).first()).toBeAttached();
  // Tomorrow can be the first available day after 23:00 in Crimea, at scrollLeft = 0.
  await expect.poll(() => scroller.evaluate((element, dateKey) => {
    const target = element.querySelector<HTMLElement>(`[data-date="${dateKey}"]`)!;
    const expectedLeft = Math.min(
      target.offsetLeft + target.clientLeft,
      element.scrollWidth - element.clientWidth,
    );
    return Math.abs(element.scrollLeft - expectedLeft);
  }, date)).toBeLessThanOrEqual(1);
}

async function chooseTrip(page: Page) {
  await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
  await page.getByRole("option", { name: /^Ялта/ }).first().click();
  await page.getByRole("combobox", { name: "Максимум в дороге" }).click();
  await page.getByRole("option", { name: "До 1,5 часов" }).click();
  await page.getByRole("combobox", { name: "Дата поездки" }).click();
  await page.getByRole("option", { name: /^Завтра,/ }).click();
  const time = page.getByRole("radio", { name: /^Утро/ });
  await time.focus();
  await time.press("Space");
  const priority = page.getByRole("radio", { name: /^Тёплая вода/ });
  await priority.focus();
  await priority.press("Space");
}

for (const beachOnly of [false, true]) {
  test("restores the trip and selected date for " + (beachOnly ? "a beach" : "a coastal forecast"), async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.setFixedTime(new Date());
    let count = 0;
    let selectedDate = "";
    await page.route("**/api/recommendations", async route => {
      count++;
      const request = route.request().postDataJSON();
      selectedDate = request.date;
      await route.fulfill({ json: {
        ...recommendationResponseFixture,
        data: beachOnly ? [{ ...recommendationResponseFixture.data[0], beach: { ...recommendationResponseFixture.data[0]!.beach, slug: "popovka", name: "Поповка", coastalLocation: null } }] : recommendationResponseFixture.data,
        context: recommendationContextForRequest(request),
      } });
    });
    await page.goto("/");
    await chooseTrip(page);
    await page.getByRole("button", { name: "Подобрать место" }).click();
    const link = page.getByRole("link", { name: beachOnly ? "Открыть пляж Поповка" : "Открыть прогноз для Ялта", exact: true });
    await expect(link).toBeVisible();
    expect(await link.getAttribute("href")).toContain("date=" + selectedDate);
    await link.click();
    await expect(page).toHaveURL(new RegExp(beachOnly ? "/beaches/popovka" : "/coast/yalta"), { timeout: 20_000 });
    expect(new URL(page.url()).searchParams.get("date")).toBe(selectedDate);
    await expect(page.locator('input[name="forecastDate"]')).toHaveValue(selectedDate);
    await expectForecastDateInView(page, selectedDate);
    await page.reload();
    await expect(page.locator('input[name="forecastDate"]')).toHaveValue(selectedDate);
    await expectForecastDateInView(page, selectedDate);
    await page.getByRole("link", { name: "← К подбору", exact: true }).click();
    await expect(page).toHaveURL(/\/#preferences$/, { timeout: 20_000 });
    await expect(link).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Откуда выезжаем" })).toHaveValue("Ялта");
    await expect(page.locator('#preferences input[name="maxTravelMinutes"]')).toHaveValue("90");
    await expect(page.locator('#preferences input[name="date"]')).toHaveValue("tomorrow");
    await expect(page.getByRole("radio", { name: /Утро/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /Тёплая вода/ })).toBeChecked();
    await page.reload();
    await expect(link).toBeVisible();
    expect(count).toBe(1);
    await link.click();
    await expect(page).toHaveURL(new RegExp(beachOnly ? "/beaches/popovka" : "/coast/yalta"), { timeout: 20_000 });
    await page.goBack();
    await expect(page).toHaveURL(/\/(?:#preferences)?$/, { timeout: 20_000 });
    await expect(link).toBeVisible();
    expect(count).toBe(1);
  });
}

test("restores an unfinished form without sending a recommendation request", async ({ page }) => {
  let count = 0;
  await page.route("**/api/recommendations", route => { count++; return route.fulfill({ json: recommendationResponseFixture }); });
  await page.goto("/");
  await chooseTrip(page);
  await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Нов");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Откуда выезжаем" })).toHaveValue("Нов");
  await expect(page.locator('#preferences input[name="origin"]')).toHaveValue("");
  await expect(page.locator('#preferences input[name="maxTravelMinutes"]')).toHaveValue("90");
  await expect(page.getByRole("radio", { name: /Тёплая вода/ })).toBeChecked();
  expect(count).toBe(0);
});

test("storage failure does not prevent submitting or returning to results", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "sessionStorage", { get() { throw new Error("Storage blocked"); } }));
  let count = 0;
  await page.route("**/api/recommendations", route => {
    count++;
    const request = route.request().postDataJSON();
    return route.fulfill({ json: { ...recommendationResponseFixture, context: recommendationContextForRequest(request) } });
  });
  await page.goto("/");
  await chooseTrip(page);
  await page.getByRole("button", { name: "Подобрать место" }).click();
  const link = page.getByRole("link", { name: "Открыть прогноз для Ялта", exact: true });
  await link.click();
  await expect(page).toHaveURL(/\/coast\/yalta/, { timeout: 20_000 });
  await page.getByRole("link", { name: "← К подбору", exact: true }).click();
  await expect(link).toBeVisible();
  expect(count).toBe(1);
});


test("expired results retain the form without an automatic request", async ({ page }) => {
  let count = 0;
  await page.route("**/api/recommendations", route => {
    count++;
    const request = route.request().postDataJSON();
    return route.fulfill({ json: { ...recommendationResponseFixture, context: { ...recommendationResponseFixture.context, date: request.date } } });
  });
  await page.goto("/");
  await chooseTrip(page);
  await page.getByRole("button", { name: "Подобрать место" }).click();
  await expect(page.getByRole("heading", { name: "Куда лучше поехать к морю" })).toBeVisible();
  await page.evaluate(() => {
    const key = "kuda-krym:recommendations:v1";
    const saved = JSON.parse(sessionStorage.getItem(key)!);
    saved.resultSavedAt = Date.now() - 31 * 60 * 1000;
    sessionStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Откуда выезжаем" })).toHaveValue("Ялта");
  await expect(page.getByRole("radio", { name: /Тёплая вода/ })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Куда лучше поехать к морю" })).toHaveCount(0);
  expect(count).toBe(1);
});

test("opens the chosen alternative rather than the first result, on the trip date", async ({ page }) => {
  let date = "";
  await page.route("**/api/recommendations", route => {
    const request = route.request().postDataJSON();
    date = request.date;
    return route.fulfill({ json: {
      ...recommendationResponseFixture,
      data: Array.from({ length: 4 }, (_, index) => ({
        ...recommendationResponseFixture.data[0],
        position: index + 1,
        beach: {
          ...recommendationResponseFixture.data[0]!.beach,
          id: "f1f7c831-965f-46bb-9d34-2265ea080c7" + index,
          coastalLocation: index === 3
            ? { ...recommendationResponseFixture.data[0]!.beach.coastalLocation!, slug: "sudak", name: "Судак" }
            : recommendationResponseFixture.data[0]!.beach.coastalLocation,
        },
      })),
      context: recommendationContextForRequest(request),
      meta: { ...recommendationResponseFixture.meta, recommendationCount: 4 },
    } });
  });
  await page.goto("/");
  await chooseTrip(page);
  await page.getByRole("button", { name: "Подобрать место" }).click();
  await page.getByText("Показать остальные варианты", { exact: false }).click();
  await page.locator('section[aria-labelledby="recommendation-results-title"]').getByRole("link").filter({ hasText: "Судак" }).click();
  await expect(page).toHaveURL(/\/coast\/sudak/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Погода: Судак" })).toBeVisible();
  await expect(page.locator('input[name="forecastDate"]')).toHaveValue(date);
});


for (const mismatch of [null, "origin", "priority", "travel-limit"] as const) {
  test("restores the form and " + (mismatch ? "discards mismatched " + mismatch + " results" : "keeps matching results") + " without another request", async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({reducedMotion: "reduce"});
    let requests = 0;
    await page.route("**/api/recommendations", route => {
      requests++;
      return route.fulfill({json: {...recommendationResponseFixture, context: recommendationContextForRequest(route.request().postDataJSON())}});
    });
    await page.goto("/");
    await expect(page.getByRole("tab").first()).toBeEnabled();
    await chooseTrip(page);
    await page.getByRole("button", {name: "Подобрать место", exact: true}).click();
    const results = page.getByRole("heading", {name: "Куда лучше поехать к морю"});
    await expect(results).toBeVisible();
    await page.evaluate(mismatch => {
      const key = "kuda-krym:recommendations:v1";
      const saved = JSON.parse(sessionStorage.getItem(key)!);
      if (mismatch === "origin") saved.result.context.origin.code = "simferopol";
      if (mismatch === "priority") saved.result.context.priority = "COMFORT";
      if (mismatch === "travel-limit") saved.result.context.maxTravelMinutes = 180;
      sessionStorage.setItem(key, JSON.stringify(saved));
    }, mismatch);
    await page.reload();
    await expect(page.getByRole("tab").first()).toBeEnabled();
    await expect(page.getByRole("combobox", {name: "Откуда выезжаем"})).toHaveValue("Ялта");
    await expect(page.locator('#preferences input[name="maxTravelMinutes"]')).toHaveValue("90");
    await expect(page.locator('#preferences input[name="date"]')).toHaveValue("tomorrow");
    await expect(page.getByRole("radio", {name: /Утро/})).toBeChecked();
    await expect(page.getByRole("radio", {name: /Тёплая вода/})).toBeChecked();
    if (mismatch) await expect(results).toHaveCount(0);
    else await expect(results).toBeVisible();
    expect(requests).toBe(1);
  });
}
