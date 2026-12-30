import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { describeLine, newRun, updateRun, lineGuidance, Run } from "./practice";
import { splitTextIntoLines } from "./textSplitting";
import { cue } from "@/components/practice/GuidanceMessage";
import { fingerCue, keyName } from "../korean/keys";
import {
  complexVowelSequences,
  compoundFinalSequences,
  CONSONANTS,
  VOWELS,
  FINALS,
} from "../korean/mappings";

const csv = readFileSync("../curriculum/v2.csv", "utf8");
// This fixture stores a quoted JSON column immediately before difficulty and order.
const lessons = csv
  .trimEnd()
  .split(/\r?\n/)
  .slice(1)
  .map((row) => {
    const id = row.split(",")[0];
    const column = row.match(/,"(\{.*\})",\d+,\d+$/)?.[1];
    if (!column) throw new Error("Missing content for " + id);
    const { targetText } = JSON.parse(column.replaceAll('""', '"'));
    return { id, text: targetText as string };
  });

it("matches the backend's canonical two-set strokes across the v2 candidate", () => {
  expect(lessons).toHaveLength(150);
  const manifest = JSON.parse(
    readFileSync("../curriculum/manifest.json", "utf8"),
  );
  const hashes: Record<string, string> = {};
  for (const { id, text: targetText } of lessons) {
    hashes[id] = createHash("sha256")
      .update(describeLine(targetText).strokes.join(""))
      .digest("hex");
  }
  expect(hashes).toEqual(manifest.strokes);
});

// A forward two-set IME for the audit. Build the visible value from keys,
// independently of the practice engine's comparison against the target.
const joined = new Map(
  Object.entries({ ...complexVowelSequences, ...compoundFinalSequences }).map(
    ([char, pair]) => [pair.join(""), char],
  ),
);
function type(value: string, stroke: string) {
  const last = value.slice(-1);
  const head = value.slice(0, -1);
  const vowel = VOWELS.indexOf(stroke);
  function syllable(initial: string) {
    return String.fromCharCode(
      0x1100 + CONSONANTS.indexOf(initial),
      0x1161 + vowel,
    ).normalize("NFC");
  }
  if (CONSONANTS.includes(last) && vowel >= 0) return head + syllable(last);
  if (!/[가-힣]/u.test(last)) return value + stroke;
  const [onset, medial, final] = last.normalize("NFD");
  const tail = final ? FINALS[final.charCodeAt(0) - 0x11a7] : "";
  const body = onset + medial;
  function withFinal(c: string) {
    return (
      head +
      (
        body + (c ? String.fromCharCode(0x11a7 + FINALS.indexOf(c)) : "")
      ).normalize("NFC")
    );
  }
  if (vowel >= 0 && tail) {
    const [stay, move] = compoundFinalSequences[tail] ?? ["", tail];
    return withFinal(stay) + syllable(move);
  }
  if (vowel >= 0) {
    const combined = joined.get(VOWELS[medial.charCodeAt(0) - 0x1161] + stroke);
    if (combined)
      return (
        head +
        (
          onset + String.fromCharCode(0x1161 + VOWELS.indexOf(combined))
        ).normalize("NFC")
      );
  }
  const next = tail ? joined.get(tail + stroke) : stroke;
  return next && FINALS.includes(next) ? withFinal(next) : value + stroke;
}

const physical = new Map<string, string>();
function row(symbols: string, keys: string, shift = false) {
  [...symbols].forEach((s, i) =>
    physical.set(s, (shift ? "Shift + " : "") + keys[i]),
  );
}
row(
  "ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ",
  "QWERTYUIOPASDFGHJKLZXCVBNM",
);
row("ㅃㅉㄸㄲㅆㅒㅖ", "QWERTOP", true);
const symbols = "1234567890-;',./";
row(symbols, symbols);
row('!@#$%^&*()_:"<>?', symbols, true);
physical.set(" ", "Space");

// Set EXHAUSTIVE_HINTS=1 to try every other supported stroke at each step.
const alternatives = [...physical.keys()];
it.each(lessons)(
  "follows and recovers the hints in lesson $id",
  ({ id, text }) => {
    let steps = 0;
    const parts = splitTextIntoLines(text, 35);
    expect(parts.join(" "), id).toBe(text);
    for (const part of parts) {
      const target = describeLine(part);
      let run = newRun(target);
      function fail(kind: string): never {
        throw new Error(`${id} — ${kind} after "${run.value}" in "${part}"`);
      }
      function guide(state: Run, shift = false) {
        return lineGuidance(target, state.line, shift);
      }
      function edit(
        state: Run,
        value: string,
        live = true,
        event = "insertCompositionText",
      ) {
        return updateRun(state, target, value, live, event, steps + 1);
      }
      function undo(state: Run, value: string, live = false) {
        return edit(state, value, live, "deleteContentBackward");
      }
      function backspace(state: Run) {
        return state.line.invalid && guide(state).keys.includes("backspace");
      }
      for (const [i, stroke] of target.strokes.entries()) {
        steps++;
        const name = physical.get(stroke);
        const hand = fingerCue(stroke);
        if (
          !name ||
          name !== keyName(stroke) ||
          hand?.key !== (stroke === " " ? "Space" : name.slice(-1)) ||
          !!hand.shiftSide !== name.startsWith("Shift")
        )
          fail("physical key");
        for (const shift of [false, true]) {
          const guidance = guide(run, shift);
          const message = cue({
            guidance,
            invalid: run.line.invalid,
            stroke,
            commit: false,
            done: false,
          });
          if (
            !message?.includes(name) ||
            !guidance.keys.length ||
            guidance.keys.includes("backspace")
          )
            fail("next key");
          if (
            shift &&
            !name.startsWith("Shift") &&
            !message?.includes("Release Shift")
          )
            fail("held Shift");
        }
        const mistakes =
          process.env.EXHAUSTIVE_HINTS === "1"
            ? alternatives
            : [stroke === "ㅏ" ? "ㅓ" : "ㅏ"];
        for (const mistake of mistakes) {
          if (mistake === stroke) continue;
          const wrong = edit(run, type(run.value, mistake));
          if (!backspace(wrong) || wrong.errors !== 1)
            fail("wrong key " + mistake);
          // A wrong vowel may open a separate block, committing the previous
          // one. Only an in-place correction guarantees the preedit stays live.
          const separate =
            wrong.value.startsWith(run.value) && run.line.partial;
          const fixed = undo(wrong, run.value, run.composing && !separate);
          if (
            separate
              ? !backspace(fixed)
              : fixed.line.invalid ||
                fixed.line.matched !== i ||
                guide(fixed).keys.includes("backspace")
          )
            fail("undo " + mistake);
        }
        if (run.line.partial) {
          if (run.line.carriesInitial) {
            // Another IME may commit the previous syllable before starting this one.
            const detached =
              part.slice(0, run.line.exact + 1) + target.strokes[i - 1];
            const alternate = edit(run, detached);
            if (
              alternate.line.invalid ||
              alternate.line.matched !== i ||
              guide(alternate).keys.includes("backspace")
            )
              fail("separate initial");
            if (type(detached, stroke) !== type(run.value, stroke))
              fail("rejoin");
          }
          const committed = edit(run, run.value, false, "compositionend");
          if (
            !backspace(committed) ||
            !guide(committed).message?.includes("Backspace")
          )
            fail("premature commit");
          const broken = edit(run, run.value + stroke);
          if (!backspace(broken)) fail("separate stroke");
          const remaining = undo(broken, run.value, true);
          if (!backspace(remaining)) fail("split undo");
          const clean = undo(remaining, run.value.slice(0, -1));
          if (
            clean.line.invalid ||
            clean.line.matched !== target.offsets[run.line.exact] ||
            guide(clean).keys.includes("backspace")
          )
            fail("restart");
        }
        const live = /[ㄱ-ㅣ]/u.test(stroke);
        run = edit(
          run,
          type(run.value, stroke),
          live,
          live ? "insertCompositionText" : "insertText",
        );
        if (run.line.invalid || run.line.matched !== i + 1 || run.errors)
          fail("clean composition");
      }
      run = edit(run, run.value, false, "compositionend");
      if (
        !run.end ||
        run.value !== part ||
        run.total !== target.strokes.length ||
        guide(run).keys.length
      )
        fail("finish");
    }
  },
);
