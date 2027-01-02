import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { recommendationResponseFixture, recommendationContextForRequest } from "./fixtures/recommendation-response";

async function chooseCurrentLocation(page: Page) {
  await page.getByRole("combobox", { name: "Откуда выезжаем" }).click();
  await page.getByRole("option", { name: /^Моё местоположение/ }).click();
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/departure-locations/reverse?**", (route) =>
    route.fulfill({ json: { data: { name: null } } }),
  );
  await page.route("**/api/departure-locations?**", (route) =>
    route.fulfill({ json: { data: [] } }),
  );
});

for (const width of [320, 428, 1280]) {
  test(
    "uses current coordinates only on request at " + width + "px",
    async ({ page, context }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({
        latitude: 44.612345,
        longitude: 33.531234,
        accuracy: 35,
      });
      await page.addInitScript(() => {
        const original = navigator.geolocation.getCurrentPosition.bind(
          navigator.geolocation,
        );
        Object.assign(window, { geoCalls: 0 });
        navigator.geolocation.getCurrentPosition = (...args) => {
          (window as unknown as { geoCalls: number }).geoCalls++;
          original(...args);
        };
      });
      let body: Record<string, unknown> | undefined;
      const lookups: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/api/departure-locations?"))
          lookups.push(request.url());
      });
      await page.route("**/api/recommendations", async (route) => {
        body = route.request().postDataJSON();
        const origin = body!.origin as {
          id: string;
          name: string;
          latitude: number;
          longitude: number;
        };
        await route.fulfill({
          json: {
            ...recommendationResponseFixture,
            context: {
              ...recommendationContextForRequest(route.request().postDataJSON()),
              origin: {
                code: origin.id,
                name: origin.name,
                coordinates: {
                  latitude: origin.latitude,
                  longitude: origin.longitude,
                },
              },
            },
          },
        });
      });
      await page.goto("/");
      await expect(page.getByRole("tab").first()).toBeEnabled();
      const field = page.getByRole("combobox", { name: "Откуда выезжаем" });
      const locate = () => chooseCurrentLocation(page);
      await expect(field).toHaveValue("");
      await field.click();
      await expect(page.getByRole("option").first()).toContainText(
        "Моё местоположение",
      );
      await field.press("Escape");
      expect(
        await page.evaluate(
          () => (window as unknown as { geoCalls: number }).geoCalls,
        ),
      ).toBe(0);
      if (width === 1280) {
        await field.focus();
        await field.click();
        await field.press("Enter");
      } else await locate();
      await expect(field).toHaveValue("Моё местоположение");
      await expect(page.getByRole("status")).toContainText("35 м");
      const point = JSON.parse(
        await page.locator('#preferences input[name="origin"]').inputValue(),
      );
      expect(point).toMatchObject({
        id: "geolocation:current",
        latitude: 44.612345,
        longitude: 33.531234,
      });
      await field.focus();
      await expect(field).toHaveValue("Моё местоположение");
      await field.press("Escape");
      await page.getByRole("combobox", { name: "Дата поездки" }).click();
      await page.getByRole("option", { name: /^Завтра,/ }).click();
      await page
        .getByRole("button", { name: "Подобрать место", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { level: 4, name: "Ялта", exact: true }),
      ).toBeVisible();
      expect(body?.origin).toMatchObject({
        latitude: 44.612345,
        longitude: 33.531234,
      });
      expect(
        await page.evaluate(
          () => (window as unknown as { geoCalls: number }).geoCalls,
        ),
      ).toBe(1);
      expect(
        lookups.some((url) =>
          decodeURIComponent(url).includes("Моё местоположение"),
        ),
      ).toBe(false);
      await page.reload();
      await expect(page.getByRole("tab").first()).toBeEnabled();
      await expect(field).toHaveValue("Моё местоположение");
      expect(
        await page.evaluate(
          () => (window as unknown as { geoCalls: number }).geoCalls,
        ),
      ).toBe(0);
      await field.focus();
      await expect(field).toHaveValue("Моё местоположение");
      await field.press("Escape");
      if (width === 428)
        expect(
          (
            await new AxeBuilder({ page })
              .include("#preferences")
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      await field.fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      await expect(
        page.locator('#preferences input[name="origin"]'),
      ).toHaveValue("yalta");
      await expect(
        page.getByRole("button", { name: "Моё местоположение", exact: true }),
      ).toHaveCount(0);
    },
  );
}

for (const [code, text] of [
  [1, "Доступ к геопозиции запрещён"],
  [2, "Проверьте геолокацию"],
  [3, "вовремя"],
] as const) {
  test(
    "keeps manual selection after geolocation error " + code,
    async ({ page }) => {
      await page.addInitScript((code) => {
        Object.defineProperty(navigator, "geolocation", {
          value: {
            getCurrentPosition(
              _success: unknown,
              error: (value: { code: number }) => void,
            ) {
              error({ code });
            },
          },
        });
      }, code);
      await page.goto("/");
      await expect(page.getByRole("tab").first()).toBeEnabled();
      const field = page.getByRole("combobox", { name: "Откуда выезжаем" });
      await field.fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      await chooseCurrentLocation(page);
      await expect(page.getByRole("status")).toContainText(text);
      await expect(field).toHaveValue("Ялта");
      await expect(
        page.locator('#preferences input[name="origin"]'),
      ).toHaveValue("yalta");
      await expect(
        page.getByRole("button", { name: "Подобрать место", exact: true }),
      ).toBeEnabled();
    },
  );
}

test("rejects an outside point and supports retry", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 55.75,
    longitude: 37.62,
    accuracy: 50,
  });
  await page.goto("/");
  await expect(page.getByRole("tab").first()).toBeEnabled();
  const locate = () => chooseCurrentLocation(page);
  await locate();
  await expect(page.getByRole("status")).toContainText(
    "вне области поиска Крыма",
  );
  await expect(
    page.getByRole("button", { name: "Подобрать место", exact: true }),
  ).toBeDisabled();
  await context.setGeolocation({
    latitude: 45.36,
    longitude: 36.47,
    accuracy: 5000,
  });
  await locate();
  await expect(
    page.getByRole("combobox", { name: "Откуда выезжаем" }),
  ).toHaveValue("Моё местоположение");
  await expect(page.getByRole("status")).toContainText("5 км");
});

test("ignores late positioning after manual input or cancellation", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const callbacks: PositionCallback[] = [];
    Object.assign(window, { geoCallbacks: callbacks });
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition(success: PositionCallback) {
          callbacks.push(success);
        },
      },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("tab").first()).toBeEnabled();
  const locate = () => chooseCurrentLocation(page);
  const field = page.getByRole("combobox", { name: "Откуда выезжаем" });
  await locate();
  await expect(page.getByRole("status")).toContainText(
    "Определяем местоположение",
  );
  await field.fill("Ялта");
  await page.getByRole("option", { name: /^Ялта/ }).first().click();
  const resolve = (index: number) =>
    page.evaluate((index) => {
      const callbacks = (
        window as unknown as { geoCallbacks: PositionCallback[] }
      ).geoCallbacks;
      callbacks[index]!({
        coords: { latitude: 44.61, longitude: 33.53, accuracy: 30 },
        timestamp: Date.now(),
      } as GeolocationPosition);
    }, index);
  await resolve(0);
  await expect(field).toHaveValue("Ялта");
  await locate();
  await field.click();
  await page.getByRole("option", { name: /^Отменить определение/ }).click();
  await resolve(1);
  await expect(field).toHaveValue("Ялта");
  await locate();
  await resolve(2);
  await expect(field).toHaveValue("Моё местоположение");
});

for (const mode of ["unsupported", "insecure"] as const) {
  test("explains " + mode + " geolocation", async ({ page }) => {
    await page.addInitScript((mode) => {
      if (mode === "unsupported")
        Object.defineProperty(navigator, "geolocation", { value: undefined });
      else Object.defineProperty(window, "isSecureContext", { value: false });
    }, mode);
    await page.goto("/");
    await expect(page.getByRole("tab").first()).toBeEnabled();
    await chooseCurrentLocation(page);
    await expect(page.getByRole("status")).toContainText(
      mode === "unsupported" ? "не поддерживает" : "HTTPS",
    );
    await expect(
      page.getByRole("combobox", { name: "Откуда выезжаем" }),
    ).toHaveValue("");
  });
}

for (const name of ["Севастополь", "Лавровое"] as const) {
  test(
    "displays resolved settlement " + name + " and preserves exact coordinates",
    async ({ page, context }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({
        latitude: 44.612345,
        longitude: 33.531234,
        accuracy: 35,
      });
      let calls = 0;
      await page.route("**/api/departure-locations/reverse?**", (route) => {
        calls++;
        const url = new URL(route.request().url());
        expect(url.searchParams.get("latitude")).toBe("44.612345");
        expect(url.searchParams.get("longitude")).toBe("33.531234");
        return route.fulfill({ json: { data: { name } } });
      });
      await page.goto("/");
      await expect(page.getByRole("tab").first()).toBeEnabled();
      expect(calls).toBe(0);
      await chooseCurrentLocation(page);
      const field = page.getByRole("combobox", { name: "Откуда выезжаем" });
      await expect(field).toHaveValue(name);
      await expect(page.getByRole("status")).toContainText("35 м");
      expect(
        JSON.parse(
          await page.locator('#preferences input[name="origin"]').inputValue(),
        ),
      ).toMatchObject({
        id: "geolocation:current",
        name,
        latitude: 44.612345,
        longitude: 33.531234,
      });
      await page.reload();
      await expect(page.getByRole("tab").first()).toBeEnabled();
      await expect(field).toHaveValue(name);
      expect(calls).toBe(1);
      await field.fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      await expect(
        page.locator('#preferences input[name="origin"]'),
      ).toHaveValue("yalta");
    },
  );
}

test("keeps coordinates when reverse geocoding fails", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 44.61,
    longitude: 33.53,
    accuracy: 30,
  });
  await page.route("**/api/departure-locations/reverse?**", (route) =>
    route.fulfill({ status: 503, json: { error: { message: "offline" } } }),
  );
  await page.goto("/");
  await expect(page.getByRole("tab").first()).toBeEnabled();
  await chooseCurrentLocation(page);
  await expect(
    page.getByRole("combobox", { name: "Откуда выезжаем" }),
  ).toHaveValue("Моё местоположение");
  await expect(
    page.getByRole("button", { name: "Подобрать место", exact: true }),
  ).toBeEnabled();
});

test("ignores a late settlement name after manual selection", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 44.61,
    longitude: 33.53,
    accuracy: 30,
  });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = false;
  await page.route("**/api/departure-locations/reverse?**", async (route) => {
    started = true;
    await pending;
    await route
      .fulfill({ json: { data: { name: "Севастополь" } } })
      .catch(() => {});
  });
  await page.goto("/");
  await expect(page.getByRole("tab").first()).toBeEnabled();
  await chooseCurrentLocation(page);
  await expect.poll(() => started).toBe(true);
  const field = page.getByRole("combobox", { name: "Откуда выезжаем" });
  await field.fill("Ялта");
  await page.getByRole("option", { name: /^Ялта/ }).first().click();
  release();
  await expect(field).toHaveValue("Ялта");
  await expect(page.locator('#preferences input[name="origin"]')).toHaveValue(
    "yalta",
  );
});
