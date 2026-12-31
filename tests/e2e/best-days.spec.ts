import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Departure autocomplete is covered separately; keep day-selection tests independent of Photon.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/departure-locations?**", (route) =>
    route.fulfill({ json: { data: [] } }),
  );
});

for (const width of [320, 428, 1000, 1280]) {
  test(
    "compares real forecast dates and preserves both search modes at " +
      width +
      "px",
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      let searchRequests = 0;
      page.on("request", (request) => {
        if (request.url().includes("/api/best-days?")) searchRequests++;
      });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/");
      const where = page.getByRole("tab", {
        name: "Куда поехать",
        exact: true,
      });
      const when = page.getByRole("tab", {
        name: "Когда поехать",
        exact: true,
      });
      await expect(where).toHaveAttribute("aria-selected", "true");
      await when.click();
      const panel = page.getByRole("tabpanel", {
        name: "Когда поехать",
        exact: true,
      });
      await panel
        .getByRole("combobox", { name: "Куда хотите поехать" })
        .fill("ял");
      const destination = panel.getByRole("combobox", {
        name: "Куда хотите поехать",
      });
      await expect(destination).toHaveAttribute(
        "placeholder",
        "Выберите город или посёлок",
      );
      await expect(panel.getByRole("option")).toHaveCount(1);
      await destination.fill("несуществующий поселок");
      await expect(panel.getByRole("listbox")).toContainText(
        "Ничего не найдено",
      );
      await expect(
        panel.getByRole("button", {
          name: "Найти подходящие дни",
          exact: true,
        }),
      ).toBeDisabled();
      const submit = panel.getByRole("button", { name: "Найти подходящие дни", exact: true });
      await expect(submit).toHaveCSS("cursor", "default");
      await submit.focus();
      await expect(panel.getByRole("tooltip")).toHaveText("Выберите город или посёлок из списка — тогда можно будет подобрать дни.");
      await submit.press("Enter");
      expect(searchRequests).toBe(0);
      await submit.press("Escape");
      await expect(panel.getByRole("tooltip")).toBeHidden();
      await destination.fill("ял");
      await destination.press("Enter");
      await expect(destination).toHaveValue("Ялта");
      const timeChoices = panel.getByRole("group", {
        name: "Время у моря",
        exact: true,
      });
      await expect(timeChoices.getByRole("radio")).toHaveCount(4);
      await expect(
        timeChoices.getByRole("radio", {
          name: "Весь день 08:00–20:00",
          exact: true,
        }),
      ).toBeChecked();
      const priorityChoices = panel.getByRole("group", {
        name: "Приоритет подбора",
        exact: true,
      });
      expect((await timeChoices.boundingBox())!.y).toBeLessThan(
        (await priorityChoices.boundingBox())!.y,
      );
      await timeChoices.getByText("Утро", { exact: true }).click();
      await expect(
        timeChoices.getByRole("radio", {
          name: "Утро 08:00–13:00",
          exact: true,
        }),
      ).toBeChecked();
      const loaded = page.waitForResponse((response) =>
        response.url().includes("/api/best-days?"),
      );
      await panel
        .getByRole("button", { name: "Найти подходящие дни", exact: true })
        .click();
      const response = await loaded;
      expect(response.ok()).toBe(true);
      const body = await response.json();
      expect(body.data.length).toBeGreaterThan(0);
      const results = panel.getByRole("region", {
        name: "Лучшие дни для поездки",
      });
      await expect(results).toBeVisible();
      const first = results.getByRole("article").first();
      const score = first.getByLabel(
        "Общая оценка условий: " + body.data[0].score + " из 100",
      );
      await expect(score).toContainText("из 100");
      expect(
        await score.evaluate((el) => getComputedStyle(el).backgroundColor),
      ).not.toBe("rgba(0, 0, 0, 0)");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await first.evaluate((el) =>
          [...el.children].every(
            (child) => child.scrollWidth <= child.clientWidth + 1,
          ),
        ),
      ).toBe(true);
      if (width === 428) {
        const axe = await new AxeBuilder({ page })
          .include("#preferences")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(axe.violations).toEqual([]);
      }
      await page.locator("#preferences").screenshot({
        path: "test-results/best-days-city-search-" + width + ".png",
        style:
          'header:has(nav[aria-label="Основная навигация"]) { visibility: hidden !important; }',
      });
      await where.click();
      await expect(
        page.getByRole("button", { name: "Подобрать место", exact: true }),
      ).toBeVisible();
      await when.click();
      await expect(
        panel.getByRole("combobox", { name: "Куда хотите поехать" }),
      ).toHaveValue("Ялта");
      await expect(results).toBeVisible();
      const date = body.data[0].date;
      await first.getByRole("link", { name: /Прогноз:/ }).click();
      await expect(page).toHaveURL(new RegExp("/coast/yalta.*date=" + date));
      await expect(page.locator('input[name="forecastDate"]')).toHaveValue(
        date,
      );
      await page
        .getByRole("link", { name: "← К подбору", exact: true })
        .click();
      await expect(when).toHaveAttribute("aria-selected", "true");
      await expect(results).toBeVisible();
      await expect(
        panel.getByRole("combobox", { name: "Куда хотите поехать" }),
      ).toHaveValue("Ялта");
      await page.reload();
      await expect(when).toHaveAttribute("aria-selected", "true");
      await expect(results).toBeVisible();
      expect(searchRequests).toBe(1);
      expect(errors).toEqual([]);
    },
  );
}

test("explains empty results and allows retry after an error", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("tab", { name: "Когда поехать", exact: true }).click();
  const panel = page.getByRole("tabpanel", {
    name: "Когда поехать",
    exact: true,
  });
  await panel.getByRole("combobox", { name: "Куда хотите поехать" }).click();
  await panel.getByRole("option", { name: "Ялта", exact: true }).click();
  let responseBody: Record<string, unknown>;
  await page.route("**/api/best-days?*", async (route) => {
    const response = await route.fetch();
    responseBody = await response.json();
    await route.fulfill({ response, json: { ...responseBody, data: [] } });
  });
  await panel
    .getByRole("button", { name: "Найти подходящие дни", exact: true })
    .click();
  await expect(panel.getByRole("status")).toContainText(
    "не найдено двух часов подряд",
  );
  const forecastLink = panel.getByRole("link", {
    name: "Посмотреть прогноз: Ялта",
    exact: true,
  });
  await expect(forecastLink).toHaveAttribute(
    "href",
    "/coast/yalta?from=recommendations#forecast-timeline-title",
  );
  await forecastLink.click();
  await expect(page).toHaveURL(
    /\/coast\/yalta\?from=recommendations#forecast-timeline-title$/,
  );
  await page.getByRole("link", { name: "← К подбору", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Когда поехать", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    panel.getByRole("combobox", { name: "Куда хотите поехать" }),
  ).toHaveValue("Ялта");
  await expect(forecastLink).toBeVisible();
  await page.unroute("**/api/best-days?*");
  await page.route("**/api/best-days?*", (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          code: "UNAVAILABLE",
          message: "Не удалось загрузить прогноз. Попробуйте ещё раз.",
        },
      },
    }),
  );
  await panel
    .getByRole("button", { name: "Найти подходящие дни", exact: true })
    .click();
  await expect(panel.getByRole("alert")).toContainText("Попробуйте ещё раз");
  await expect(
    panel.getByRole("button", { name: "Найти подходящие дни", exact: true }),
  ).toBeEnabled();
});
