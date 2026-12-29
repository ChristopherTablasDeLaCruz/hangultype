import type { CSSProperties } from "react";

// Fixed trajectories keep hydration deterministic. The two sides share a
// mirrored burst, with staggered timing and no timer or frame loop.
const pieces = Array.from(
  { length: 26 },
  (_, i) =>
    ({
      "--drift": 5 + ((i * 13) % 32) + "vw",
      "--rise": -(31 + ((i * 7) % 25)) + "svh",
      "--peak": 4 + ((i * 17) % 76) + "px",
      "--spin": (i % 2 ? 1 : -1) * (260 + ((i * 43) % 360)) + "deg",
      "--delay": ((i * 83) % 230) + "ms",
      "--duration": 1350 + ((i * 137) % 480) + "ms",
    }) as CSSProperties,
);

export function LessonConfetti() {
  return (
    <div className="lesson-confetti" aria-hidden="true">
      {["left", "right"].map((side) => (
        <div key={side}>
          {pieces.map((style, index) => (
            <i key={index} style={style} />
          ))}
        </div>
      ))}
    </div>
  );
}
