import { Run } from "@/utils/typing/practice";

interface CharacterDisplayProps {
  chars: string[];
  line: Run["line"];
}

function visible(char: string) {
  return char === " " ? "␣" : char;
}

export function CharacterDisplay({ chars, line }: CharacterDisplayProps) {
  const typed = line.typed.chars;
  const cursor = line.exact;
  return (
    <span
      aria-hidden="true"
      lang="ko"
      className="characters"
      data-long={chars.length > 9}
    >
      {Array.from({ length: Math.max(chars.length, typed.length) }, (_, i) => {
        const target = chars[i];
        const actual = typed[i];
        const partial = i === cursor && line.partial;
        const wrong = actual !== undefined && actual !== target && !partial;
        return (
          <span
            key={i}
            data-current={i === cursor}
            data-wrong={wrong}
            data-matched={i < cursor}
            data-partial={partial}
          >
            <span>{visible(wrong || partial ? actual : target)}</span>
            {(wrong || partial) && (
              <small>{target ? "→" + visible(target) : "⌫"}</small>
            )}
          </span>
        );
      })}
    </span>
  );
}
