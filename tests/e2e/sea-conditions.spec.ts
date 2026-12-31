import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { recommendationResponseFixture } from "./fixtures/recommendation-response";

for (const width of [320, 428, 1280]) {
  test(
    "personal sea conditions work in both searches at " + width + "px",
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      let submitted: Record<string, unknown> | undefined;
      await page.route("**/api/recommendations", async (route) => {
        submitted = route.request().postDataJSON();
        await route.fulfill({
          json: {
            ...recommendationResponseFixture,
            context: {
              ...recommendationResponseFixture.context,
              date: submitted!.date,
              priority:
                submitted!.minWaterTemperatureCelsius === undefined
                  ? recommendationResponseFixture.context.priority
                  : "CUSTOM",
              conditions:
                submitted!.minWaterTemperatureCelsius === undefined
                  ? undefined
                  : {
                      minWaterTemperatureCelsius: 24,
                      minWaveHeightMeters: 0.2,
                      maxWaveHeightMeters: 0.5,
                      maxWindSpeedMetersPerSecond: 6,
                    },
            },
          },
        });
      });
      await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      await expect(page.getByRole("tab").first()).toBeEnabled();
      const where = page.getByRole("tabpanel", {
        name: "Куда поехать",
        exact: true,
      });
      const whereDetails = where
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: "Свои условия" }) });
      await expect(whereDetails).not.toHaveAttribute("open");
      await whereDetails.locator("summary").click();
      const fields = where.getByRole("group", {
        name: "Свои условия моря",
        exact: true,
      });
      const water = fields.getByRole("spinbutton", {
        name: "Вода не холоднее, °C",
        exact: true,
      });
      const minWave = fields.getByRole("spinbutton", {
        name: "Волны от, м",
        exact: true,
      });
      const maxWave = fields.getByRole("spinbutton", {
        name: "Волны до, м",
        exact: true,
      });
      const wind = fields.getByRole("spinbutton", {
        name: "Ветер не сильнее, м/с",
        exact: true,
      });
      await expect(water).toHaveAttribute("min", "5");
      await expect(water).toHaveAttribute("max", "32");
      await expect(maxWave).toHaveAttribute("step", "0.1");
      await expect(maxWave).toHaveAttribute("max", "5");
      await expect(water).toHaveAttribute("placeholder", "Не задано");
      await expect(wind).toHaveAttribute("max", "12");
      await maxWave.fill("0.5");
      await minWave.fill("0.8");
      await expect(maxWave).toHaveValue("0.8");
      await maxWave.fill("0.4");
      await expect(minWave).toHaveValue("0.4");
      await water.fill("40");
      expect(
        await water.evaluate(
          (input) => (input as HTMLInputElement).validity.rangeOverflow,
        ),
      ).toBe(true);
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeDisabled();
      if (width === 428) {
        await whereDetails.locator("summary").click();
        await where
          .getByRole("button", { name: "Подобрать место", exact: true })
          .click();
        await expect(
          page.getByRole("heading", { name: "Куда лучше поехать к морю" }),
        ).toBeVisible();
        expect(submitted).not.toHaveProperty("minWaterTemperatureCelsius");
        await whereDetails.locator("summary").click();
        await expect(water).toHaveValue("40");
      }
      await water.fill("24");
      await minWave.fill("0.2");
      await maxWave.fill("0.5");
      await wind.fill("6");
      await where
        .getByRole("combobox", { name: "Откуда выезжаем" })
        .fill("Ялта");
      await where.getByRole("option", { name: /^Ялта/ }).first().click();
      await where.getByRole("combobox", { name: "Дата поездки" }).click();
      await where.getByRole("option", { name: /^Завтра,/ }).click();
      await whereDetails.locator("summary").click();
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
      await expect(
        whereDetails.locator('input[name="minWaterTemperatureCelsius"]'),
      ).toBeDisabled();
      await where
        .getByRole("button", { name: "Подобрать место", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Куда лучше поехать к морю" }),
      ).toBeVisible();
      expect(submitted).not.toHaveProperty("minWaveHeightMeters");
      expect(submitted).not.toHaveProperty("maxWaveHeightMeters");
      expect(submitted).not.toHaveProperty("minWaterTemperatureCelsius");
      expect(submitted).not.toHaveProperty("maxWindSpeedMetersPerSecond");
      await whereDetails.locator("summary").click();
      await expect(water).toHaveValue("24");
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeDisabled();
      await where
        .getByRole("button", { name: "Подобрать место", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Варианты по вашим условиям" }),
      ).toBeVisible();
      await expect(where.getByLabel(/Общая оценка условий/)).toHaveCount(0);
      await expect(
        where.getByText("Соответствует вашим условиям").first(),
      ).toBeVisible();
      expect(submitted).toMatchObject({
        minWaterTemperatureCelsius: 24,
        minWaveHeightMeters: 0.2,
        maxWaveHeightMeters: 0.5,
        maxWindSpeedMetersPerSecond: 6,
      });

      await page
        .getByRole("tab", { name: "Когда поехать", exact: true })
        .click();
      const when = page.getByRole("tabpanel", {
        name: "Когда поехать",
        exact: true,
      });
      await when
        .getByRole("combobox", { name: "Куда хотите поехать" })
        .fill("ял");
      await when.getByRole("option", { name: "Ялта", exact: true }).click();
      await when.locator("summary", { hasText: "Свои условия" }).click();
      const dayWater = when.getByRole("spinbutton", {
        name: "Вода не холоднее, °C",
        exact: true,
      });
      await expect(dayWater).toHaveValue("");
      await dayWater.fill("32");
      await when
        .getByRole("button", { name: "Найти подходящие дни", exact: true })
        .click();
      await expect(when.getByRole("status")).toContainText(
        "По вашим условиям вариантов не найдено",
      );
      await expect(
        when.getByText(/В прогнозе не подтвердились ограничения:/),
      ).toContainText("вода не холоднее 32 °C");
      await expect(
        when.getByRole("link", {
          name: "Посмотреть прогноз: Ялта",
          exact: true,
        }),
      ).toBeVisible();
      await when
        .getByRole("button", { name: "Сбросить параметры", exact: true })
        .click();
      await expect(dayWater).toHaveValue("");
      await dayWater.fill("24");
      await when
        .getByRole("spinbutton", { name: "Волны от, м", exact: true })
        .fill("0.2");
      await when
        .getByRole("spinbutton", { name: "Волны до, м", exact: true })
        .fill("0.5");
      await when
        .getByRole("spinbutton", { name: "Ветер не сильнее, м/с", exact: true })
        .fill("6");
      const responsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/api/best-days?") &&
          response.url().includes("minWaterTemperatureCelsius=24"),
      );
      await when
        .getByRole("button", { name: "Найти подходящие дни", exact: true })
        .click();
      const response = await responsePromise;
      expect(response.ok()).toBe(true);
      const body = await response.json();
      expect(body.query).toMatchObject({
        minWaterTemperatureCelsius: 24,
        minWaveHeightMeters: 0.2,
        maxWaveHeightMeters: 0.5,
        maxWindSpeedMetersPerSecond: 6,
      });
      expect(body.data.length).toBeGreaterThan(0);
      for (const day of body.data) {
        expect(
          day.conditions.seaSurfaceTemperatureCelsius,
        ).toBeGreaterThanOrEqual(24);
        expect(day.conditions.waveHeightMeters).toBeGreaterThanOrEqual(0.2);
        expect(day.conditions.waveHeightMeters).toBeLessThanOrEqual(0.5);
        expect(day.conditions.windSpeedMetersPerSecond).toBeLessThanOrEqual(6);
      }
      await expect(when.getByRole("article").first()).toBeVisible();
      await expect(when.getByLabel(/Общая оценка условий/)).toHaveCount(0);
      await expect(
        when.getByText("Соответствует вашим условиям").first(),
      ).toBeVisible();
      await when
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: "Свои условия" }) })
        .screenshot({
          path: "test-results/sea-conditions-scene-" + width + ".png",
        });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      if (width === 428)
        expect(
          (
            await new AxeBuilder({ page })
              .include("#preferences")
              .withTags(["wcag2a", "wcag2aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
      await page.reload();
      await expect(
        page.getByRole("tab", { name: "Когда поехать", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      await expect(when.getByRole("article").first()).toBeVisible();
      await expect(
        when.locator("details").filter({
          has: page.locator("summary", { hasText: "Свои условия" }),
        }),
      ).toHaveAttribute("open", "");
      await expect(dayWater).toHaveValue("24");
      await page
        .getByRole("tab", { name: "Куда поехать", exact: true })
        .click();
      await expect(whereDetails).toHaveAttribute("open", "");
      await expect(water).toHaveValue("24");
      await where
        .getByRole("button", { name: "Сбросить параметры", exact: true })
        .click();
      await expect(water).toHaveValue("");
      await expect(minWave).toHaveValue("");
      await expect(maxWave).toHaveValue("");
      await expect(wind).toHaveValue("");
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeChecked();
      await page
        .getByRole("tab", { name: "Когда поехать", exact: true })
        .click();
      await when.locator("summary", { hasText: "Свои условия" }).click();
      await expect(
        when.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
      const ordinaryResponse = page.waitForResponse((response) =>
        response.url().includes("/api/best-days?"),
      );
      await when
        .getByRole("button", { name: "Найти подходящие дни", exact: true })
        .click();
      const ordinary = await ordinaryResponse;
      expect(
        new URL(ordinary.url()).searchParams.has("minWaveHeightMeters"),
      ).toBe(false);
      expect(
        new URL(ordinary.url()).searchParams.has("minWaterTemperatureCelsius"),
      ).toBe(false);
      await expect(
        when.getByRole("heading", { name: "Лучшие дни для поездки" }),
      ).toBeVisible();
      await page.reload();
      const paused = when
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: "Свои условия" }) });
      await expect(paused).not.toHaveAttribute("open");
      await expect(
        when.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
      await paused.locator("summary").click();
      await expect(dayWater).toHaveValue("24");
      await expect(
        when.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeDisabled();
    },
  );
}

test("requested five-metre waves retain danger warnings in results and forecast", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_STRONG_WAVES !== "1",
    "Run with the strong-wave provider fixture",
  );
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 428, height: 926 });
  await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
  await expect(page.getByRole("tab").first()).toBeEnabled();
  await page.getByRole("tab", { name: "Когда поехать", exact: true }).click();
  const panel = page.getByRole("tabpanel", {
    name: "Когда поехать",
    exact: true,
  });
  await panel.getByRole("combobox", { name: "Куда хотите поехать" }).fill("ял");
  await panel.getByRole("option", { name: "Ялта", exact: true }).click();
  await panel.locator("summary", { hasText: "Свои условия" }).click();
  await panel
    .getByRole("spinbutton", { name: "Волны от, м", exact: true })
    .fill("4");
  await panel
    .getByRole("spinbutton", { name: "Волны до, м", exact: true })
    .fill("5");
  await panel
    .getByRole("button", { name: "Найти подходящие дни", exact: true })
    .click();
  await expect(
    panel.getByRole("heading", { name: "Дни по вашим условиям" }),
  ).toBeVisible();
  const first = panel.getByRole("article").first();
  await expect(first).toContainText("Соответствует вашим условиям");
  await expect(first).toContainText("купание опасно");
  await expect(first).toContainText("5 м");
  await expect(panel.getByLabel(/Общая оценка условий/)).toHaveCount(0);
  await first.screenshot({
    path: "test-results/sea-conditions-danger-result.png",
  });
  await first.getByRole("link", { name: /Прогноз:/ }).click();
  await expect(page.locator("#forecast-days-timeline")).toContainText(
    "купание опасно",
  );
  await expect(
    page.getByRole("region", { name: "Оценка текущих условий" }),
  ).toBeVisible();
  await page
    .locator("#forecast-days-timeline")
    .screenshot({ path: "test-results/sea-conditions-danger-forecast.png" });
});

for (const width of [428, 1280]) {
  test(
    "custom conditions preserve the heading position during animation at " +
      width +
      "px",
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.addInitScript(() => {
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (keyframes, options) {
          const animation = animate.call(this, keyframes, options);
          if (this.matches("details, details > div")) {
            animation.pause();
            animation.currentTime = 0;
          }
          return animation;
        };
      });
      await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      await expect(page.getByRole("tab").first()).toBeEnabled();
      for (const mode of ["Куда поехать", "Когда поехать"]) {
        await page.getByRole("tab", { name: mode, exact: true }).click();
        const panel = page.getByRole("tabpanel", { name: mode, exact: true });
        if (mode === "Когда поехать")
          await expect(
            panel.getByRole("combobox", { name: "Куда хотите поехать" }),
          ).toBeVisible();
        const details = panel.locator("details").filter({
          has: page.locator("summary", { hasText: "Свои условия" }),
        });
        const summary = details.locator("summary");
        await summary.scrollIntoViewIfNeeded();
        const anchorScroll = await page.evaluate(() => window.scrollY);
        const top = (await summary.boundingBox())!.y;
        const collapsed = (await details.boundingBox())!.height;
        const umbrella = summary.locator("svg");
        await expect(umbrella).toHaveAttribute("data-expanded", "false");
        const foldedWidth = (await umbrella.locator("g").boundingBox())!.width;
        if (
          width === 428 &&
          mode === "Куда поехать" &&
          test.info().project.name === "chromium"
        )
          await summary.screenshot({
            path: "test-results/beach-scene-folded.png",
          });
        const priorities = panel.getByRole("group", {
          name: "Приоритет подбора",
          exact: true,
        });
        const priorityHeight = (await priorities.boundingBox())!.height;
        await expect(
          panel.getByRole("group", { name: "Время у моря", exact: true }),
        ).toBeVisible();
        await summary.evaluate((element) => (element as HTMLElement).click());
        await expect
          .poll(() =>
            details.evaluate((element) => element.getAnimations().length),
          )
          .toBe(1);
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        expect(
          Math.abs((await details.boundingBox())!.height - collapsed),
        ).toBeLessThan(2);
        await details.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .forEach((animation) => (animation.currentTime = 80)),
        );
        const earlyHeight = (await details.boundingBox())!.height;
        await details.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .forEach((animation) => (animation.currentTime = 160)),
        );
        const middle = (await details.boundingBox())!.height;
        expect(
          await details.evaluate(
            (element) =>
              getComputedStyle(element.querySelector(":scope > div")!).opacity,
          ),
        ).toBe("1");
        expect(middle).toBeGreaterThan(collapsed);
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        await details.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .forEach((animation) => animation.finish()),
        );
        await expect
          .poll(() =>
            details.evaluate((element) => element.getAnimations().length),
          )
          .toBe(0);
        const expanded = (await details.boundingBox())!.height;
        expect(expanded).toBeGreaterThan(middle);
        expect(earlyHeight - collapsed).toBeLessThan(
          (expanded - collapsed) * 0.35,
        );
        await expect(umbrella).toHaveAttribute("data-expanded", "true");
        expect(
          (await umbrella.locator("g").boundingBox())!.width,
        ).toBeGreaterThan(foldedWidth * 3);
        if (
          width === 428 &&
          mode === "Куда поехать" &&
          test.info().project.name === "chromium"
        )
          await summary.screenshot({
            path: "test-results/beach-scene-open.png",
          });
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        await details
          .getByRole("spinbutton", {
            name: "Вода не холоднее, °C",
            exact: true,
          })
          .fill("24");
        expect(
          Math.abs((await priorities.boundingBox())!.height - priorityHeight),
        ).toBeLessThan(2);
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: "instant" }),
          anchorScroll,
        );
        await summary.evaluate((element) => (element as HTMLElement).click());
        await expect
          .poll(() =>
            details.evaluate((element) => element.getAnimations().length),
          )
          .toBe(1);
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        expect(
          Math.abs((await details.boundingBox())!.height - expanded),
        ).toBeLessThan(2);
        await details.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .forEach((animation) => (animation.currentTime = 160)),
        );
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        const closing = (await details.boundingBox())!.height;
        expect(closing).toBeLessThan(expanded);
        expect(closing).toBeGreaterThan(collapsed);
        await details.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .forEach((animation) => animation.finish()),
        );
        await expect(details).not.toHaveAttribute("open");
        expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(
          2,
        );
        expect(
          Math.abs((await details.boundingBox())!.height - collapsed),
        ).toBeLessThan(2);
      }
    },
  );
}

for (const mode of ["where", "when"] as const) {
  test(
    "ignores superseded responses in " + mode + " search",
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let received!: () => void;
      const firstReceived = new Promise<void>((resolve) => {
        received = resolve;
      });
      let delivered!: () => void;
      const firstDelivered = new Promise<void>((resolve) => {
        delivered = resolve;
      });
      let count = 0;
      await page.route(
        mode === "where" ? "**/api/recommendations" : "**/api/best-days?*",
        async (route) => {
          const first = ++count === 1;
          const body =
            mode === "where"
              ? structuredClone(recommendationResponseFixture)
              : await (await route.fetch()).json();
          if (mode === "where") {
            const request = route.request().postDataJSON();
            body.context.date = request.date;
            body.context.priority =
              request.priority === "warm_water" ? "WARM_WATER" : "CALM_SEA";
            body.data[0].beach.name = first
              ? "Запоздалый результат"
              : "Актуальный результат";
          } else {
            body.location.name = first
              ? "Запоздалый результат"
              : "Актуальный результат";
          }
          if (first) {
            received();
            await gate;
          }
          try {
            await route.fulfill({ json: body });
          } finally {
            if (first) delivered();
          }
        },
      );
      await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      const label = mode === "where" ? "Куда поехать" : "Когда поехать";
      await page.getByRole("tab", { name: label, exact: true }).click();
      const panel = page.getByRole("tabpanel", { name: label, exact: true });
      if (mode === "where") {
        await panel
          .getByRole("combobox", { name: "Дата поездки", exact: true })
          .click();
        await panel.getByRole("option", { name: /Завтра/ }).click();
      } else {
        const place = panel.getByRole("combobox", {
          name: "Куда хотите поехать",
        });
        await place.fill("ял");
        await place.press("Enter");
      }
      const submit = panel.getByRole("button", {
        name: mode === "where" ? "Подобрать место" : "Найти подходящие дни",
        exact: true,
      });
      await submit.click();
      await firstReceived;
      await panel.getByText("Тёплая вода", { exact: true }).click();
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(
        panel.getByText("Актуальный результат", { exact: mode === "where" }),
      ).toBeVisible();
      release();
      await firstDelivered;
      await expect(submit).toBeEnabled();
      await expect(
        panel.getByText("Запоздалый результат", { exact: false }),
      ).toHaveCount(0);
      await expect(panel.getByRole("alert")).toHaveCount(0);
      await page.reload();
      await expect(
        page.getByText("Актуальный результат", { exact: mode === "where" }),
      ).toBeVisible();
    },
  );
}

test("keeps simultaneous searches independent without scrolling to a hidden result", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received!: () => void;
  const pending = new Promise<void>((resolve) => {
    received = resolve;
  });
  await page.route("**/api/recommendations", async (route) => {
    const body = structuredClone(recommendationResponseFixture);
    body.context.date = route.request().postDataJSON().date;
    body.data[0]!.beach.name = "Ответ подбора пляжа";
    received();
    await gate;
    await route.fulfill({ json: body });
  });
  await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
  const where = page.getByRole("tabpanel", {
    name: "Куда поехать",
    exact: true,
  });
  await where
    .getByRole("combobox", { name: "Дата поездки", exact: true })
    .click();
  await where.getByRole("option", { name: /Завтра/ }).click();
  await where
    .getByRole("button", { name: "Подобрать место", exact: true })
    .click();
  await pending;
  const whenTab = page.getByRole("tab", { name: "Когда поехать", exact: true });
  await whenTab.click();
  const when = page.getByRole("tabpanel", {
    name: "Когда поехать",
    exact: true,
  });
  const destination = when.getByRole("combobox", {
    name: "Куда хотите поехать",
  });
  await destination.fill("ял");
  await destination.press("Enter");
  await when
    .getByRole("button", { name: "Найти подходящие дни", exact: true })
    .click();
  await expect(
    when.getByRole("region", { name: "Лучшие дни для поездки" }),
  ).toBeVisible();
  const scrollY = await page.evaluate(() => window.scrollY);
  release();
  await expect(
    page
      .locator("#trip-panel-where")
      .getByText("Ответ подбора пляжа", { exact: true }),
  ).toBeAttached();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await expect(whenTab).toHaveAttribute("aria-selected", "true");
  expect(
    Math.abs((await page.evaluate(() => window.scrollY)) - scrollY),
  ).toBeLessThan(2);
  await page.getByRole("tab", { name: "Куда поехать", exact: true }).click();
  await expect(
    page.getByText("Ответ подбора пляжа", { exact: true }),
  ).toBeVisible();
});

for (const width of [320, 428, 1280]) {
  test(
    "off-season filters work in both searches at " + width + "px",
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      let submitted: Record<string, unknown> | undefined;
      await page.route("**/api/recommendations", async (route) => {
        submitted = route.request().postDataJSON();
        const custom =
          submitted!.dryWeather === true ||
          submitted!.minAirTemperatureCelsius !== undefined;
        await route.fulfill({
          json: {
            ...recommendationResponseFixture,
            context: {
              ...recommendationResponseFixture.context,
              date: submitted!.date,
              priority: custom ? "CUSTOM" : "CALM_SEA",
              ...(custom
                ? {
                    conditions: {
                      minAirTemperatureCelsius:
                        submitted!.minAirTemperatureCelsius,
                      dryWeather: submitted!.dryWeather,
                    },
                  }
                : {}),
            },
          },
        });
      });
      await page.goto("/");
      await page.getByRole("combobox", { name: "Откуда выезжаем" }).fill("Ялта");
      await page.getByRole("option", { name: /^Ялта/ }).first().click();
      const where = page.getByRole("tabpanel", {
        name: "Куда поехать",
        exact: true,
      });
      const whereDetails = where
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: "Свои условия" }) });
      await whereDetails.locator("summary").click();
      const air = where.getByRole("spinbutton", {
        name: "Воздух не холоднее, °C",
        exact: true,
      });
      const dry = where.getByRole("checkbox", {
        name: "Без осадков",
        exact: true,
      });
      await expect(whereDetails.getByRole("spinbutton")).toHaveCount(5);
      await expect(air).toHaveAttribute("min", "-20");
      await expect(air).toHaveAttribute("max", "35");
      await expect(dry).not.toBeChecked();
      await dry.check();
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeDisabled();
      await dry.uncheck();
      await expect(
        where.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
      await expect(air).toHaveAttribute("inputmode", "text");
      await air.pressSequentially("-5");
      await expect(air).toHaveValue("-5");
      await air.fill("0");
      await dry.check();
      await where
        .getByRole("combobox", { name: "Дата поездки", exact: true })
        .click();
      await where.getByRole("option", { name: /Завтра/ }).click();
      await where
        .getByRole("button", { name: "Подобрать место", exact: true })
        .click();
      await expect(
        where.getByRole("heading", { name: "Варианты по вашим условиям" }),
      ).toBeVisible();
      expect(submitted).toMatchObject({
        minAirTemperatureCelsius: 0,
        dryWeather: true,
      });
      expect(submitted).not.toHaveProperty("minWaterTemperatureCelsius");
      expect(submitted).not.toHaveProperty("maxWaveHeightMeters");
      expect(submitted).not.toHaveProperty("maxWindSpeedMetersPerSecond");
      await whereDetails.locator("summary").click();
      await where
        .getByRole("button", { name: "Подобрать место", exact: true })
        .click();
      await expect(
        where.getByRole("heading", { name: "Куда лучше поехать к морю" }),
      ).toBeVisible();
      expect(submitted).not.toHaveProperty("minAirTemperatureCelsius");
      expect(submitted).not.toHaveProperty("dryWeather");
      await whereDetails.locator("summary").click();
      await expect(air).toHaveValue("0");
      await expect(dry).toBeChecked();
      await where
        .getByRole("button", { name: "Сбросить параметры", exact: true })
        .click();
      await expect(air).toHaveValue("");
      await expect(dry).not.toBeChecked();
      await page
        .getByRole("tab", { name: "Когда поехать", exact: true })
        .click();
      const when = page.getByRole("tabpanel", {
        name: "Когда поехать",
        exact: true,
      });
      const place = when.getByRole("combobox", { name: "Куда хотите поехать" });
      await place.fill("ял");
      await when.getByRole("option", { name: "Ялта", exact: true }).click();
      const details = when
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: "Свои условия" }) });
      await details.locator("summary").click();
      const dayAir = when.getByRole("spinbutton", {
        name: "Воздух не холоднее, °C",
        exact: true,
      });
      const dayDry = when.getByRole("checkbox", {
        name: "Без осадков",
        exact: true,
      });
      await dayAir.fill("0");
      await dayDry.focus();
      await page.keyboard.press("Space");
      await expect(dayDry).toBeChecked();
      const responsePromise = page.waitForResponse((response) =>
        response.url().includes("/api/best-days?"),
      );
      await when
        .getByRole("button", { name: "Найти подходящие дни", exact: true })
        .click();
      const response = await responsePromise;
      expect(response.ok()).toBe(true);
      const body = await response.json();
      expect(body.query).toMatchObject({
        minAirTemperatureCelsius: 0,
        dryWeather: true,
      });
      expect(body.query).not.toHaveProperty("minWaterTemperatureCelsius");
      expect(body.data.length).toBeGreaterThan(0);
      await expect(
        when.getByRole("heading", { name: "Дни по вашим условиям" }),
      ).toBeVisible();
      await expect(when.getByLabel(/Общая оценка условий/)).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 428) {
        await test.step("checks off-season form accessibility", async () => {
          expect(
            (
              await new AxeBuilder({ page })
                .include("#preferences")
                .withTags(["wcag2a", "wcag2aa"])
                .analyze()
            ).violations,
          ).toEqual([]);
        });
      }
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      });
      await details.screenshot({
        path: "test-results/off-season-" + width + ".png",
        style: "header { visibility: hidden !important; }",
      });
      await page.reload();
      await expect(dayAir).toHaveValue("0");
      await expect(dayDry).toBeChecked();
      await expect(when.getByRole("article").first()).toBeVisible();
      await when
        .getByRole("button", { name: "Сбросить параметры", exact: true })
        .click();
      await expect(dayAir).toHaveValue("");
      await expect(dayDry).not.toBeChecked();
      await expect(
        when.getByRole("radio", { name: "Спокойное море", exact: true }),
      ).toBeEnabled();
    },
  );
}
