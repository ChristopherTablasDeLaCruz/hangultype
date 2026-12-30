import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { warmups } from "@/utils/typing/warmups";
import { learningPath } from "@/utils/typing/path";
import { Course } from "./Course";

it("opens the recommended stage and unit with a keyboard accessible selector", () => {
  const html = renderToStaticMarkup(
    createElement(Course, learningPath(warmups, ["vowels", "consonants"])),
  );
  expect(html).toMatch(/aria-pressed="true"[^>]*>Syllables/);
  expect(html).toContain('aria-controls="stage"');
  expect(html).toMatch(/<details[^>]*open/);
  expect(html).toContain("lesson=syllables");
  expect(html).not.toContain("lesson=vowels");
});
it("keeps completion counts unknown when progress is unavailable", () => {
  const html = renderToStaticMarkup(
    createElement(Course, learningPath(warmups)),
  );
  expect(html).toContain("2 lessons");
  expect(html).not.toContain("complete");
  expect(html).not.toContain("Stories");
});
