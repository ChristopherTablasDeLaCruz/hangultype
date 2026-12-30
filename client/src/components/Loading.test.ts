import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Loading } from "./Loading";

it("announces the pending task once and hides decorative keycaps", () => {
  const html = renderToStaticMarkup(
    createElement(Loading, { label: "Loading lessons…" }),
  );
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-hidden="true"');
  expect(html.match(/Loading lessons…/g)).toHaveLength(1);
});
