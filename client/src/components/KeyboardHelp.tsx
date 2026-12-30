"use client";
import { HomeRow } from "./practice/Hints";

import { useRef, useState } from "react";
import { normalizeHangul } from "@/utils/korean/decomposition";
import { Icon } from "./Icon";

export function keyboardCheck(value: string) {
  if (!value) return "Look for ㅗ in the box.";
  if (normalizeHangul(value) === "ㅗ")
    return "You found ㅗ! You’re ready to try a lesson.";
  if (/[a-z]/i.test(value))
    return "That’s English. Switch to Korean 2-Set, erase the letters and try H again.";
  return "Almost! Clear the box and try just ㅗ.";
}

export function KeyboardHelp({
  compact = false,
  onDismiss,
}: {
  compact?: boolean;
  onDismiss?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  return (
    <>
      <button
        className={compact ? "nav-item" : "plain-button"}
        aria-label="Keyboard help"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="keyboard" />
        <span>
          <span className="help-prefix">Keyboard </span>help
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="setup-title"
        className="paper setup"
        onClose={() => {
          setValue("");
          onDismiss?.();
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="setup-title">Set up Korean 2-Set</h2>
          <button
            className="plain-button"
            aria-label="Close help"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <p>
          Ask a grown-up to help add Korean in your device’s keyboard settings.
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <b>Mac</b> — Choose 2-Set Korean in the input menu at the top of the
            screen.
          </li>
          <li>
            <b>Windows</b> — Press Windows + Space to choose Korean. Click A to
            switch to <span lang="ko">가</span>.
          </li>
          <li>
            <b>Phone or tablet</b> — Use the globe or hold Space to pick Korean.
            Choose the 2-Set or QWERTY layout.
          </li>
        </ul>
        <HomeRow />
        <label htmlFor="try-key" className="block font-bold">
          Try H or tap <span lang="ko">ㅗ</span> on your keyboard.
        </label>
        <div className="flex gap-3">
          <input
            id="try-key"
            ref={input}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            lang="ko"
            className="field min-w-0"
            aria-describedby="check"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button
            className="btn light"
            onClick={() => {
              setValue("");
              input.current?.focus();
            }}
          >
            Clear
          </button>
        </div>
        <p role="status" id="check">
          {keyboardCheck(value)}
        </p>
        <button className="btn" onClick={() => dialog.current?.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}
