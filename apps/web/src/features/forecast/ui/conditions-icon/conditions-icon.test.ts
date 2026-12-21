import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConditionsIcon } from "./conditions-icon";

describe("consistent forecast icons", () => {
  it.each(["clear", "clear-night", "partly-cloudy", "partly-cloudy-night", "cloudy", "cloudy-night", "rain", "heavy-rain", "snow", "sleet", "freezing-rain", "fog", "thunder", "precipitation"])("renders %s in the same SVG canvas", variant => {
    const markup = renderToStaticMarkup(createElement(ConditionsIcon, { variant }));
    expect(markup.match(/<svg/g)).toHaveLength(1);
    expect(markup).toContain('viewBox="0 0 48 44"');
    expect(markup).toContain('width="48" height="44"');
    expect(markup).not.toContain("<i");
  });
  it("retains separate rain and snow indicators in mixed precipitation", () => {
    const markup = renderToStaticMarkup(createElement(ConditionsIcon, { variant: "sleet" }));
    expect(markup).toContain('data-precipitation="snow"');
    expect(markup).toContain('data-precipitation="rain"');
  });
  it("uses the same overcast cloud for day and night", () => {
    expect(renderToStaticMarkup(createElement(ConditionsIcon, { variant: "cloudy" })))
      .toBe(renderToStaticMarkup(createElement(ConditionsIcon, { variant: "cloudy-night" })));
  });
});
