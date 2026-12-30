import { useMemo } from "react";
import {
  fingerCue,
  keyName,
  shiftedKeys,
  punctuation,
} from "@/utils/korean/keys";
import { KeyboardHands } from "./KeyboardHands";

type KeyboardProps = {
  activeKeys: string[];
  guideKeys: string[];
  focusKeys: string[];
  shiftActive: boolean;
  showHands?: boolean;
  stroke?: string;
  numberRow?: boolean;
};

// Each unit is a quarter key. The hand overlay uses these same key centers.
const rows = [
  { offset: 4, keys: [..."1234567890-"] },
  { offset: 6, keys: [..."ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ", "backspace"] },
  { offset: 7, keys: [..."ㅁㄴㅇㄹㅎㅗㅓㅏㅣ;'"] },
  { offset: 0, keys: ["shift", ..."ㅋㅌㅊㅍㅠㅜㅡ,./", "shift"] },
  { offset: 15, keys: [" "] },
];
const wideKeys: Record<string, number> = {
  "left Shift": 9,
  "right Shift": 8,
  Backspace: 11,
  Space: 24,
};
const layout = rows.map(({ offset, keys }, row) => {
  let column = offset;
  return keys.map((key, i) => {
    const side = key === "shift" ? (i === 0 ? "left" : "right") : undefined;
    const name = side
      ? side + " Shift"
      : key === "backspace"
        ? "Backspace"
        : keyName(key);
    const span = wideKeys[name] ?? 4;
    const center = {
      x: (column + span / 2) * 15,
      y: row === 4 ? 223.2 : 29.2 + 66.4 * (row - 1),
    };
    const start = column + 1;
    column += span;
    return { key, name, side, center, start, span };
  });
});
export const keyCenters = Object.fromEntries(
  layout.flat().map((k) => [k.name, k.center]),
);

export default function KoreanKeyboard({
  activeKeys,
  guideKeys,
  focusKeys,
  shiftActive,
  showHands,
  stroke,
  numberRow,
}: KeyboardProps) {
  const correcting = guideKeys.includes("backspace");
  const next = correcting ? "backspace" : stroke;
  // Keys-only and requested hints still need the physical key and both
  // Shift keys for shifted punctuation and Hangul.
  const cue = useMemo(() => (next ? fingerCue(next) : undefined), [next]);
  return (
    <div className="keyboard" aria-hidden="true">
      <div className="keyboard-layout">
        {layout.map((row, i) =>
          i === 0 && !numberRow ? null : (
            <div className="key-row" key={i}>
              {row.map(({ key, side, name, start, span }) => {
                // Either Shift works. Only the hand overlay recommends a side.
                const active = side ? shiftActive : activeKeys.includes(key);
                const shifted = shiftedKeys[key] ?? punctuation[key];
                const symbol = shiftActive && shifted ? shifted : key;
                const guide =
                  guideKeys.includes(key) ||
                  (shifted && guideKeys.includes(shifted)) ||
                  cue?.key === name ||
                  (side && cue?.shiftSide);
                return (
                  <div
                    key={name}
                    style={{ gridColumn: start + " / span " + span }}
                    data-key={key === " " ? "space" : key}
                    data-active={active}
                    data-guide={!!guide}
                    data-focus={focusKeys.includes(symbol)}
                  >
                    <span className="key-label">
                      {side ? (
                        "Shift"
                      ) : key === " " ? (
                        "Space"
                      ) : key === "backspace" ? (
                        "⌫"
                      ) : punctuation[key] ? (
                        <>
                          {key}
                          <small>{punctuation[key]}</small>
                        </>
                      ) : (
                        <>
                          <span lang="ko">{symbol}</span>
                          <small>{name}</small>
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          ),
        )}
        {showHands && (
          <div className="hand-layer">
            <KeyboardHands cue={cue} centers={keyCenters} />
          </div>
        )}
      </div>
    </div>
  );
}
