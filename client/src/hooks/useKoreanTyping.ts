import { useState, useRef, useMemo, useEffect } from "react";
import { qwertyToKorean, KEY_FLASH_MS } from "@/utils/korean/mappings";
import {
  describeLine,
  lineGuidance,
  newRun,
  updateRun,
} from "@/utils/typing/practice";

export function useKoreanTyping(lines: ReturnType<typeof describeLine>[]) {
  const [index, setIndex] = useState(0);
  const target = lines[index];
  const [run, setRun] = useState(() => newRun(target));
  const [activeKeys, setActiveKeys] = useState<string[]>([]);
  const [shiftPressed, setShiftPressed] = useState(false);
  const flashTimeouts = useRef(new Map<string, number>());

  useEffect(() => {
    const timers = flashTimeouts.current;
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, []);

  useEffect(() => {
    const next = lines[index + 1];
    if (!run.end || !next) return;
    const timer = setTimeout(() => {
      setRun((prev) => ({
        ...newRun(next),
        total: prev.total,
        errors: prev.errors,
        misses: prev.misses,
        pasted: prev.pasted,
        start: prev.start,
      }));
      setIndex(index + 1);
    }, 500);
    return () => clearTimeout(timer);
  }, [run.end, index, lines]);

  const guidance = useMemo(
    () => lineGuidance(target, run.line, shiftPressed, run.locked),
    [target, run.line, shiftPressed, run.locked],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Shift") setShiftPressed(true);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key =
      e.code === "Space"
        ? " "
        : e.key === "Backspace"
          ? "backspace"
          : qwertyToKorean[e.code];
    if (!key) return;
    setActiveKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    const timers = flashTimeouts.current;
    clearTimeout(timers.get(key));
    timers.set(
      key,
      window.setTimeout(() => {
        setActiveKeys((prev) => prev.filter((k) => k !== key));
        timers.delete(key);
      }, KEY_FLASH_MS),
    );
  }

  function change(value: string, inputType: string, composing?: boolean) {
    const now = Date.now();
    setRun((prev) =>
      updateRun(
        prev,
        target,
        value,
        composing ?? prev.composing,
        inputType,
        now,
      ),
    );
  }

  return {
    index,
    run,
    guidance,
    activeKeys,
    shiftPressed,
    finished: !!run.end && index === lines.length - 1,
    finishLine: (input: HTMLInputElement) => {
      input.blur();
      // Some keyboards omit compositionend on blur. An explicit finish
      // still checks the final DOM value, including any cancellation.
      change(input.value, "compositionend", false);
    },
    dismissWarning: () => setRun((prev) => ({ ...prev, warning: false })),
    inputProps: {
      value: run.value,
      readOnly: !!run.end,
      onKeyDown: handleKeyDown,
      onKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Shift") setShiftPressed(false);
      },
      onBlur: () => setShiftPressed(false),
      onCompositionStart: () =>
        setRun((prev) => ({ ...prev, composing: true })),
      onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) =>
        change(e.currentTarget.value, "compositionend", false),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const event = e.nativeEvent as InputEvent;
        change(
          e.currentTarget.value,
          event.inputType ?? "",
          event.isComposing || undefined,
        );
      },
    },
  };
}
