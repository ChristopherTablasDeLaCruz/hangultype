import { breakDownSyllable, normalizeHangul } from "../korean/decomposition";
import {
  complexVowelSequences,
  compoundFinalSequences,
} from "../korean/mappings";
import { getSmartGuidance, SmartGuidance } from "../korean/guidance";

// A two-set stroke is a base or shifted key. Compound finals and vowels
// expand, so e.g. 읽 and 일ㄱ have the same strokes while composing 일기.
export function describeLine(text: string) {
  const chars = Array.from(normalizeHangul(text));
  const strokes: string[] = [];
  const jamo: string[] = [];
  const slots: number[] = [];
  const positions: number[] = [];
  const offsets: number[] = [];
  chars.forEach((char, index) => {
    offsets.push(strokes.length);
    for (const part of breakDownSyllable(char)) {
      const keys = complexVowelSequences[part] ??
        compoundFinalSequences[part] ?? [part];
      for (const key of keys) {
        slots.push(jamo.length);
        positions.push(index);
        strokes.push(key);
      }
      jamo.push(part);
    }
  });
  return { chars, strokes, slots, jamo, positions, offsets };
}
type Line = ReturnType<typeof describeLine>;

function commonPrefix(a: string[], b: string[]) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
}

export function analyzeLine(target: Line, value: string) {
  const typed = describeLine(value);
  const exact = commonPrefix(target.chars, typed.chars);
  const complete =
    exact === target.chars.length && exact === typed.chars.length;
  // After a character diverges, only that character can still recompose.
  // Separate compatibility letters such as ㅎㅏ cannot earn both strokes of 하.
  const matched = Math.min(
    commonPrefix(target.strokes, typed.strokes),
    typed.offsets[exact + 1] ?? typed.strokes.length,
  );
  // An unfinished final syllable can already contain the next initial.
  // Earlier unjoined jamo (ㅎㅏ instead of 하) cannot be fixed by typing on.
  const partial =
    exact === typed.chars.length - 1 &&
    matched === typed.strokes.length &&
    matched < target.strokes.length &&
    (target.positions[matched] === exact ||
      (target.positions[matched] === exact + 1 &&
        matched === target.offsets[exact + 1] + 1 &&
        /[가-힣]/u.test(typed.chars[exact]) &&
        /[가-힣]/u.test(target.chars[exact + 1])));
  const invalid = !complete && !partial && exact < typed.chars.length;
  const slot = target.slots[matched] ?? target.jamo.length;
  return { typed, exact, complete, partial, matched, invalid, slot };
}
type Analysis = ReturnType<typeof analyzeLine>;

export function lineGuidance(
  target: Line,
  line: Analysis,
  shift: boolean,
  locked: number | null,
): SmartGuidance {
  if (line.complete) return { keys: [] };
  if (line.invalid) {
    return {
      keys: ["backspace"],
      message: "Backspace to correct the highlighted text",
    };
  }
  // Canonicalize the matched prefix for hints even if an IME temporarily
  // grouped two target jamo into a single compound final.
  const prefix = target.jamo.slice(0, line.slot);
  if (line.matched > 0 && target.slots[line.matched - 1] === line.slot) {
    prefix.push(target.strokes[line.matched - 1]);
  }
  return getSmartGuidance(
    target.jamo,
    line.slot,
    prefix.join(""),
    shift,
    new Set(locked === null ? [] : [locked]),
  );
}

export function measureEdit(
  target: Line,
  before: Analysis,
  after: Analysis,
  inputType: string,
) {
  const previous = before.typed.strokes;
  const current = after.typed.strokes;
  const start = commonPrefix(previous, current);
  let end = current.length;
  let oldEnd = previous.length;
  while (
    end > start &&
    oldEnd > start &&
    previous[oldEnd - 1] === current[end - 1]
  ) {
    oldEnd--;
    end--;
  }
  // Count new strokes only. Deletion, IME resegmentation and duplicate
  // compositionend/input events must never count as new attempts.
  if (inputType.startsWith("delete") || end === start) {
    return { total: 0, errors: 0, misses: [], latin: false };
  }
  let errors = 0;
  const misses: string[] = [];
  for (let i = start; i < end; i++) {
    if (
      current[i] !== target.strokes[i] ||
      (after.invalid && i === after.matched) ||
      (i === end - 1 && after.invalid && after.matched === current.length)
    ) {
      errors++;
      const expected = target.chars[target.positions[i]];
      if (expected && /[ㄱ-ㅎㅏ-ㅣ가-힣]/u.test(expected))
        misses.push(expected);
    }
  }
  const latin =
    /[a-z]/i.test(current[end - 1]) &&
    !/[a-z]/i.test(target.strokes[end - 1] ?? "");
  return { total: end - start, errors, misses, latin };
}

export function reviewCharacters(misses: string[]) {
  const counts = new Map<string, number>();
  for (const char of misses) counts.set(char, (counts.get(char) ?? 0) + 1);
  return [...counts.keys()]
    .sort((a, b) => counts.get(b)! - counts.get(a)!)
    .slice(0, 6);
}

export function progressPercent(
  previous: number,
  line: Analysis,
  total: number,
  finished: boolean,
) {
  if (finished) return 100;
  if (!total) return 0;
  return Math.min(99, Math.round((100 * (previous + line.matched)) / total));
}

export function newRun(target: Line) {
  return {
    value: "",
    line: analyzeLine(target, ""),
    composing: false,
    warning: false,
    locked: null as number | null,
    start: 0,
    end: 0,
    total: 0,
    errors: 0,
    misses: [] as string[],
    pasted: false,
  };
}
export type Run = ReturnType<typeof newRun>;

export function updateRun(
  run: Run,
  target: Line,
  value: string,
  composing: boolean,
  inputType: string,
  now: number,
): Run {
  if (run.end) return run;
  const line = analyzeLine(target, value);
  const edit = measureEdit(target, run.line, line, inputType);
  const start = run.start || (edit.total ? now : 0);
  const secondStroke =
    line.matched > 0 && target.slots[line.matched - 1] === line.slot;
  // Undoing a wrong compound within one block (괘 → 고) still permits
  // the correct second key. Only a separate follow-up breaks the IME slot.
  const brokenSlot = line.invalid && line.typed.chars.length > line.exact + 1;
  const locked =
    secondStroke && (run.locked === line.slot || brokenSlot) ? line.slot : null;
  return {
    value,
    line,
    composing,
    locked,
    start,
    end: line.complete && !composing ? now : 0,
    total: run.total + edit.total,
    errors: run.errors + edit.errors,
    misses: edit.misses.length ? run.misses.concat(edit.misses) : run.misses,
    warning: value === run.value ? run.warning : edit.latin,
    pasted:
      run.pasted ||
      inputType === "insertFromPaste" ||
      inputType === "insertFromDrop",
  };
}
