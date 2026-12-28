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
      className="flex flex-wrap gap-x-1 gap-y-2 font-mono text-2xl sm:text-3xl"
    >
      {Array.from({ length: Math.max(chars.length, typed.length) }, (_, i) => {
        const target = chars[i];
        const actual = typed[i];
        const partial = i === cursor && line.partial;
        const wrong = actual !== undefined && actual !== target && !partial;
        const color = partial
          ? "text-yellow-300"
          : wrong
            ? "text-rose-400"
            : i < cursor
              ? "text-emerald-400"
              : i === cursor
                ? "text-white"
                : "text-slate-400";
        return (
          <span
            key={i}
            className={`relative flex flex-col items-center min-w-[1em] ${color}`}
          >
            {i === cursor && (
              <span className="absolute -left-0.5 top-0 h-[1.25em] w-0.5 bg-cyan-400 animate-caret" />
            )}
            <span
              className={
                wrong ? "underline decoration-wavy underline-offset-4" : ""
              }
            >
              {visible(wrong || partial ? actual : target)}
            </span>
            {(wrong || partial) && (
              <span className="mt-1 text-base text-slate-300">
                {target ? `→${visible(target)}` : "⌫"}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
