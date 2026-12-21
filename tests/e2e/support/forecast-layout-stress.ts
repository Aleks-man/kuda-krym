import type { Locator } from "@playwright/test";

// Deliberately extreme display values, not a meteorological forecast.
// Keep the real rendered components, CSS classes and mixed-precipitation markup.
export async function applyForecastLayoutStress(cards: Locator): Promise<void> {
  await cards.evaluateAll(elements => {
    const samples = new Map<string, SVGElement>();
    let precipitationTemplate: Element | null = null;
    for (const card of elements) {
      const symbol = card.querySelector<HTMLElement>('[role="img"]')!;
      samples.set(symbol.dataset.weather!, symbol.querySelector("svg")!);
      precipitationTemplate ??= card.querySelector("small[title]");
    }
    if (!precipitationTemplate) throw new Error("Missing real precipitation markup for layout stress");
    const scenarios = [
      { variant: "sleet", label: "Дождь со снегом", amount: true, snow: true },
      { variant: "snow", label: "Сильный снег", amount: true, snow: true },
      { variant: "freezing-rain", label: "Замерзающая морось", amount: true, snow: false },
      { variant: "partly-cloudy-night", label: "Переменная облачность", amount: false, snow: false },
      { variant: "rain", label: "Сильный ливень", amount: true, snow: false },
      { variant: "precipitation", label: "Возможны осадки", amount: false, snow: false },
    ];
    scenarios.forEach((scenario, index) => {
      const card = elements[index]!;
      const symbol = card.querySelector<HTMLElement>('[role="img"]')!;
      const sample = samples.get(scenario.variant);
      // Rain/sky variants may differ in the fixture; the mixed and snow examples must be genuine.
      if ((scenario.variant === "sleet" || scenario.variant === "snow") && !sample) throw new Error("Missing winter icon fixture");
      if (sample) symbol.replaceChildren(sample.cloneNode(true));
      symbol.dataset.weather = scenario.variant;
      symbol.setAttribute("aria-label", scenario.label);
      const label = symbol.nextElementSibling!;
      label.textContent = scenario.label;
      card.querySelector("small[title]")?.remove();
      if (scenario.amount) {
        const amount = precipitationTemplate!.cloneNode(false) as HTMLElement;
        amount.textContent = "123.4 мм осадков";
        if (scenario.snow) {
          const snow = document.createElement("span");
          snow.textContent = "123.4 см снега";
          amount.append(snow);
        }
        label.after(amount);
      }
      card.querySelector("strong")!.textContent = index % 2 ? "99°" : "−99°";
      card.querySelectorAll("dl > div").forEach(row => {
        const name = row.querySelector("dt")!.textContent!;
        const value = row.querySelector("dd")!;
        if (name === "Вода") value.textContent = "35 °C";
        else if (name === "Волна") value.textContent = "9.9 м";
        else if (name.includes("УФ")) {
          const uv = value.firstElementChild;
          if (uv) { uv.textContent = "12.3"; uv.setAttribute("data-warning", "true"); }
          else value.textContent = "12.3";
        } else value.textContent = "100%";
      });
      const wind = card.querySelector<HTMLElement>("div[aria-label][title]")!;
      wind.dataset.strong = "true";
      const speed = wind.querySelector<HTMLElement>("strong")!;
      speed.textContent = "99.9 м/с";
      speed.dataset.strong = "true";
      const gust = wind.querySelector<HTMLElement>(":scope > small")!;
      gust.textContent = "Порывы 100.0 м/с";
      gust.dataset.strong = "true";
    });
  });
}
