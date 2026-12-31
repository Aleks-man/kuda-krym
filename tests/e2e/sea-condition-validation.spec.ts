import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [320, 428, 1280]) {
  test(
    "validates custom conditions before searching at " + width + "px",
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 926 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.route("**/api/departure-locations?**", (route) =>
        route.fulfill({ json: { data: [] } }),
      );
      await page.route("**/api/best-days", (route) =>
        route.fulfill({
          json: {
            data: [
              {
                id: "00000000-0000-4000-8000-000000000001",
                slug: "yalta",
                name: "Ялта",
                region: "SOUTH_COAST",
                waterBody: "BLACK_SEA",
                weatherCoordinates: { latitude: 44.5, longitude: 34.1 },
                marineCoordinates: { latitude: 44.5, longitude: 34.1 },
                coverImage: null,
              },
            ],
            meta: { total: 1 },
          },
        }),
      );
      let requests = 0;
      await page.route("**/api/recommendations", (route) => {
        requests++;
        return route.fulfill({ status: 500, json: {} });
      });
      await page.route("**/api/best-days?**", (route) => {
        requests++;
        return route.fulfill({ status: 500, json: {} });
      });
      await page.goto("/");
      await expect(page.getByRole("tab").first()).toBeEnabled();
      for (const mode of ["Куда поехать", "Когда поехать"]) {
        await page.getByRole("tab", { name: mode, exact: true }).click();
        const panel = page.getByRole("tabpanel", { name: mode, exact: true });
        const location = panel.getByRole("combobox", {
          name:
            mode === "Куда поехать" ? "Откуда выезжаем" : "Куда хотите поехать",
        });
        await location.fill("Ялта");
        await panel.getByRole("option", { name: /^Ялта/ }).first().click();
        const button = panel.getByRole("button", {
          name:
            mode === "Куда поехать"
              ? "Подобрать место"
              : "Найти подходящие дни",
          exact: true,
        });
        const summary = panel.locator("summary", { hasText: "Свои условия" });
        await summary.click();
        const fields = panel.getByRole("group", {
          name: "Свои условия моря",
          exact: true,
        });
        const air = fields.getByRole("spinbutton", {
          name: "Воздух не холоднее, °C",
          exact: true,
        });
        const reset = fields.getByRole("button", {
          name: "Сбросить параметры",
        });
        for (const [label, raw, message] of [
          [
            "Воздух не холоднее, °C",
            "-50",
            "Введите значение от -20 до 35 °C.",
          ],
          ["Вода не холоднее, °C", "40", "Введите значение от 5 до 32 °C."],
          ["Вода не холоднее, °C", "20.5", "Введите целое число."],
          ["Ветер не сильнее, м/с", "0", "Введите значение от 1 до 12 м/с."],
          ["Ветер не сильнее, м/с", "13", "Введите значение от 1 до 12 м/с."],
          ["Волны от, м", "-0.1", "Введите значение от 0 до 5 м."],
          ["Волны до, м", "5.1", "Введите значение от 0 до 5 м."],
          ["Волны до, м", "0.25", "Введите значение с шагом 0,1 м."],
        ]) {
          const field = fields.getByRole("spinbutton", {
            name: label!,
            exact: true,
          });
          await field.fill(raw!);
          await expect(field).toBeFocused();
          await expect(field).toHaveAttribute("aria-invalid", "true");
          await expect(field).toHaveAccessibleDescription(message!);
          await expect(field).toHaveCSS("border-top-color", "rgb(166, 62, 54)");
          await expect(button).toBeDisabled();
          await field.press("Enter");
          await button.focus();
          await expect(panel.getByRole("tooltip")).toHaveText(
            "Исправьте отмеченные параметры в блоке «Свои условия».",
          );
          await button.press("Enter");
          expect(requests).toBe(0);
          await reset.click();
          await expect(field).not.toHaveAttribute("aria-invalid", "true");
          await expect(button).toBeEnabled();
        }
        await air.fill("-50");
        await expect(button).toBeDisabled();
        await air.fill("-5");
        await expect(air).not.toHaveAttribute("aria-invalid", "true");
        await expect(button).toBeEnabled();
        await air.fill("-50");
        await air.fill("");
        await expect(button).toBeEnabled();
        await air.pressSequentially("-");
        await expect(air).toHaveAttribute("aria-invalid", "true");
        await expect(air).toHaveAccessibleDescription("Введите число.");
        await expect(button).toBeDisabled();
        await reset.click();
        for (const value of ["-20", "35", "0", "-5", ""]) {
          await air.fill(value);
          await expect(air).not.toHaveAttribute("aria-invalid", "true");
          await expect(button).toBeEnabled();
        }
        await air.fill("-50");
        if (width === 428) {
          const violations = (
            await new AxeBuilder({ page })
              .include("#preferences")
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
              .analyze()
          ).violations;
          expect(violations).toEqual([]);
        }
        await summary.click();
        await expect(button).toBeEnabled();
        await summary.click();
        await expect(air).toHaveAttribute("aria-invalid", "true");
        await expect(button).toBeDisabled();
        await reset.click();
        await expect(button).toBeEnabled();
        expect(requests).toBe(0);
      }
    },
  );
}
