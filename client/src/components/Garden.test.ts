import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AccountPanel } from "./AccountPanel";

it("offers a skip link before navigation with a focusable destination", () => {
  const html = renderToStaticMarkup(
    createElement(AccountPanel, null, "Practice"),
  );
  expect(html).toMatch(/href="#main">Skip to main content<\/a><nav/);
  expect(html).toMatch(/<main id="main" tabIndex="-1"/i);
  expect(html).toContain('aria-label="Keyboard help"');
});
