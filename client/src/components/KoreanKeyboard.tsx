import { keyName, shiftedKeys } from "@/utils/korean/keys";

type KeyboardProps = {
  activeKeys: string[];
  guideKeys: string[];
  focusKeys: string[];
  shiftActive: boolean;
};

const keyboardRows = [
  [..."ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ", "backspace"],
  [..."ㅁㄴㅇㄹㅎㅗㅓㅏㅣ"],
  ["shift", ..."ㅋㅌㅊㅍㅠㅜㅡ", "shift"],
  [" "],
];

export default function KoreanKeyboard({
  activeKeys,
  guideKeys,
  focusKeys,
  shiftActive,
}: KeyboardProps) {
  return (
    <div className="keyboard" aria-hidden="true">
      {keyboardRows.map((row, i) => (
        <div className="key-row" key={i}>
          {row.map((key, j) => {
            const active =
              key === "shift" ? shiftActive : activeKeys.includes(key);
            const letter = key.length === 1 && key !== " ";
            const symbol =
              shiftActive && shiftedKeys[key] ? shiftedKeys[key] : key;
            return (
              <div
                key={j}
                data-key={key === " " ? "space" : key}
                data-active={active}
                data-guide={guideKeys.includes(key)}
                data-focus={focusKeys.includes(symbol)}
              >
                {letter ? (
                  <>
                    <span lang="ko">{symbol}</span>
                    <small>{keyName(key)}</small>
                  </>
                ) : key === "shift" ? (
                  "Shift"
                ) : key === " " ? (
                  "Space"
                ) : (
                  "⌫"
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
