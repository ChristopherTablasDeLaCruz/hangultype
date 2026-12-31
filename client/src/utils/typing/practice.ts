import { breakDownSyllable, normalizeHangul } from "../korean/decomposition";
import {
  complexVowelSequences,
  compoundFinalSequences,
} from "../korean/mappings";
import { keyName } from "../korean/keys";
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

export function analyzeLine(
  target: Line,
  value: string,
  composing = true,
  previous?: { exact: number; restart: string | null },
) {
  const typed = describeLine(value);
  const exact = commonPrefix(target.chars, typed.chars);
  const complete =
    exact === target.chars.length && exact === typed.chars.length;
  // Only the first mismatching block can still recompose.
  const blockEnd = typed.offsets[exact + 1] ?? typed.strokes.length;
  const matched = Math.min(
    commonPrefix(target.strokes, typed.strokes),
    blockEnd,
  );
  const block = typed.chars[exact];
  // 깣 is a valid intermediate for 까치 while the IME can still move ㅊ.
  const carriesInitial =
    matched === blockEnd &&
    matched === target.offsets[exact + 1] + 1 &&
    target.positions[matched] === exact + 1 &&
    /[가-힣]/u.test(block) &&
    /[가-힣]/u.test(target.chars[exact + 1]);
  const unfinished =
    matched === blockEnd &&
    matched < target.strokes.length &&
    (target.positions[matched] === exact || carriesInitial);
  // A committed block can't accept another stroke (고 + ㅏ stays 고ㅏ).
  // A separate suffix proves the same thing, even if the browser still
  // reports composition while deleting it. Remember only that exact block.
  const restart =
    unfinished &&
    block &&
    (typed.chars.length > exact + 1 ||
      !composing ||
      (previous?.exact === exact && previous.restart === block))
      ? block
      : null;
  const partial = unfinished && !restart && exact === typed.chars.length - 1;
  const invalid = !complete && !partial && exact < typed.chars.length;
  const slot = target.slots[matched] ?? target.jamo.length;
  return {
    typed,
    exact,
    complete,
    partial,
    matched,
    invalid,
    slot,
    carriesInitial,
    restart,
  };
}
type Analysis = ReturnType<typeof analyzeLine>;

export function lineGuidance(
  target: Line,
  line: Analysis,
  shift: boolean,
): SmartGuidance {
  if (line.complete) return { keys: [] };
  const { exact, carriesInitial, restart } = line;
  if (line.invalid) {
    const expected = target.chars[exact];
    if (!expected)
      return {
        keys: ["backspace"],
        message: "Press Backspace to remove the extra text.",
        koreanMessage: "Backspace로 더 입력한 글자를 지우세요.",
      };
    const stop = exact + (restart && carriesInitial ? 2 : 1);
    const goal = target.chars.slice(exact, stop).join("");
    const keys = target.strokes
      .slice(target.offsets[exact], target.offsets[stop])
      .map(keyName)
      .join(" → ");
    const suffix = line.typed.chars.slice(exact);
    if (!restart) {
      const correction =
        suffix.length > 1
          ? "Backspace to the first mistake."
          : suffix[0] === " "
            ? "Press Backspace to remove the extra space."
            : "Press Backspace.";
      const hint =
        expected === " "
          ? "Use Space for the gap."
          : `For ${goal}, use ${keys}.`;
      return {
        keys: ["backspace"],
        message: `${correction} ${hint}`,
        koreanMessage: `Backspace로 틀린 부분을 지우고 ${keys} 순서로 입력하세요.`,
      };
    }
    const remove =
      suffix.length > 2
        ? "through " + restart
        : "over " + suffix.join("").replaceAll(" ", "␣");
    const reason = carriesInitial
      ? `${target.strokes[line.matched - 1]} is stuck on ${target.chars[exact]}. `
      : "";
    return {
      keys: ["backspace"],
      koreanMessage: `Backspace로 ${restart}까지 지운 뒤 ${goal} 글자를 ${keys} 순서로 이어서 입력하세요.`,
      message: `${reason}Backspace ${remove}. Type ${goal} in one go with ${keys}.`,
    };
  }
  // Canonicalize the matched prefix for hints even if an IME temporarily
  // grouped two target jamo into a single compound final.
  const prefix = target.jamo.slice(0, line.slot);
  if (line.matched > 0 && target.slots[line.matched - 1] === line.slot) {
    prefix.push(target.strokes[line.matched - 1]);
  }
  const guidance = getSmartGuidance(
    target.jamo,
    line.slot,
    prefix.join(""),
    shift,
    new Set(),
  );
  if (!carriesInitial) {
    if (shift && !keyName(target.strokes[line.matched])?.startsWith("Shift")) {
      return { ...guidance, releaseShift: true };
    }
    return guidance;
  }
  const initial = target.strokes[line.matched - 1];
  const vowel = target.strokes[line.matched];
  const key = keyName(vowel);
  const action =
    shift && !key.startsWith("Shift") ? "Release Shift, then press" : "Press";
  const pair = target.chars.slice(exact, exact + 2).join("");
  return {
    ...guidance,
    message: `${action} ${key} for ${vowel}. In ${pair}, ${initial} moves to the next block.`,
    koreanMessage:
      (shift && !key.startsWith("Shift") ? "Shift를 놓고 " : "") +
      `${key} 키로 ${vowel} 입력 · ${initial} 자음이 다음 글자로 넘어가 ${pair} 모양이 돼요.`,
    joinsBlocks: true,
  };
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
      (i === end - 1 &&
        after.invalid &&
        !after.restart &&
        after.matched === current.length)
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
  // Only a single appended stroke at the correct frontier has a clear target.
  // Replacements, merged edits and typing past an error remain unattributed.
  const expected =
    start === previous.length &&
    start === before.matched &&
    !before.invalid &&
    end === start + 1 &&
    !latin &&
    (inputType === "insertText" || inputType === "insertCompositionText")
      ? target.strokes[start]
      : undefined;
  return { total: end - start, errors, misses, latin, expected };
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
  const progress = line.restart ? line.typed.offsets[line.exact] : line.matched;
  return Math.min(99, Math.round((100 * (previous + progress)) / total));
}

export function newRun(target: Line) {
  return {
    value: "",
    line: analyzeLine(target, ""),
    composing: false,
    warning: false,
    start: 0,
    end: 0,
    total: 0,
    errors: 0,
    buckets: {} as Record<string, { correct: number; errors: number }>,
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
  // Some browsers send the composition input type before isComposing.
  const line = analyzeLine(
    target,
    value,
    composing || inputType === "insertCompositionText",
    run.line,
  );
  const edit = measureEdit(target, run.line, line, inputType);
  let buckets = run.buckets;
  if (edit.expected) {
    const old = buckets[edit.expected] ?? { correct: 0, errors: 0 };
    buckets = {
      ...buckets,
      [edit.expected]: {
        correct: old.correct + 1 - edit.errors,
        errors: old.errors + edit.errors,
      },
    };
  }
  const start = run.start || (edit.total ? now : 0);
  return {
    value,
    line,
    composing,
    start,
    end: line.complete && !composing ? now : 0,
    buckets,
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
