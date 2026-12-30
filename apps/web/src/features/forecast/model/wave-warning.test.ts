import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { hasDangerousWaves } from "./wave-warning";
import { WaveWarning } from "../ui/wave-warning/wave-warning";
describe("wave danger warnings", () => {
  it.each([1.5, 2, 5, 8])(
    "warns about %s metre waves independently of search preferences",
    (height) => {
      expect(hasDangerousWaves(height)).toBe(true);
      expect(
        renderToStaticMarkup(createElement(WaveWarning, { height })),
      ).toContain("купание опасно");
    },
  );
  it.each([null, undefined, Number.NaN, Infinity, 0, 0.3, 1.4])(
    "does not invent a warning or label missing data safe: %s",
    (height) => {
      expect(renderToStaticMarkup(createElement(WaveWarning, { height }))).toBe(
        "",
      );
    },
  );
});
