import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { fingerCue } from "@/utils/korean/keys";

type Point = { x: number; y: number };
type Props = {
  centers: Record<string, Point>;
  cue: ReturnType<typeof fingerCue>;
};
type Tip = Point & { light: number };
const digits = [
  "pinky",
  "ring finger",
  "middle finger",
  "index finger",
  "thumb",
];
const homes = { left: "ASDF", right: ";LKJ" };

// Coordinates are local to a left hand. Mirror the right hand about the space bar.
export function handPose(
  { centers, cue }: Props,
  side: "left" | "right",
): Tip[] {
  const axis = centers.Space.x;
  const localX = (x: number) => (side === "left" ? x : 2 * axis - x);
  return digits.map((digit, i) => {
    const selected = cue?.[side] === digit;
    if (i === 4) {
      // Show one possible thumb press, keeping the center of Space legible.
      const press = selected && side === "right";
      const curl = selected
        ? 0
        : cue?.[side] === "index finger" &&
            ["V", "B", "N", "M"].includes(cue.key)
          ? 21
          : 0;
      return {
        x: axis - (press ? 46 : 67) + curl * 0.5,
        y: centers.Space.y + (press ? 0 : 21) + curl,
        light: press ? 1 : 0,
      };
    }
    const home = centers[homes[side][i]];
    const key = cue?.shiftSide === side ? side + " Shift" : cue?.key;
    const target = selected && key ? centers[key] : undefined;
    if (target) {
      // Aim for the near edge of wide keys to avoid unnecessary stretching.
      const inset = cue?.shiftSide === side ? 30 : key === "Backspace" ? 40 : 0;
      return { x: localX(target.x) + inset, y: target.y + 5, light: 1 };
    }
    return { x: localX(home.x), y: home.y + [10, -4, -11, -2][i], light: 0 };
  });
}

function useReach(target: Tip[], centers: Props["centers"]) {
  const [pose, setPose] = useState(() => {
    const rest = { centers, cue: undefined };
    return [...handPose(rest, "left"), ...handPose(rest, "right")];
  });
  const current = useRef(pose);
  useEffect(() => {
    const start = current.current;
    const update = (next: Tip[]) => {
      current.current = next;
      setPose(next);
    };
    if (start === target) return;
    if (
      window.matchMedia(
        "(prefers-reduced-motion: reduce), (pointer: coarse), (max-width: 639px)",
      ).matches
    ) {
      update(target);
      return;
    }
    let frame: number;
    const begin = performance.now();
    function step(now: number) {
      const t = Math.min(1, Math.max(0, (now - begin) / 230));
      if (t === 1) {
        update(target);
        return;
      }
      const blend = t * t * (3 - 2 * t);
      update(
        target.map(({ x, y, light }, i) => {
          const from = start[i];
          const lift = Math.min(8, Math.hypot(x - from.x, y - from.y) * 0.13);
          return {
            x: from.x + (x - from.x) * blend,
            y: from.y + (y - from.y) * blend - lift * Math.sin(t * Math.PI),
            light: from.light + (light - from.light) * blend,
          };
        }),
      );
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return pose;
}

// A finger follows the axis between its knuckle and fingertip. Rotate the
// fingertip and its nail together, including for diagonal reaches like Shift.
const roots = [
  [145, 208, 18],
  [194, 193, 21],
  [245, 187, 22],
  [296, 199, 21],
];
function outline(tip: Tip, i: number, palmLift: number) {
  const { x, y } = tip;
  const [base, root, r] = roots[i];
  const outer = (i === 0 && x < base) || (i === 3 && x > base);
  const bx = base + (x - base) * (outer ? 0.3 : 0.1);
  const by = root - palmLift + Math.max(0, y - 110) * 0.38;
  const angle = Math.atan2(x - bx, by - y);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const width = r - 3;
  const start = { x: bx - r * cos, y: by - r * sin };
  const end = { x: bx + r * cos, y: by + r * sin };
  const length = Math.hypot(x - bx, by - y);
  const left = x - width * cos,
    top = y - width * sin;
  const right = x + width * cos,
    bottom = y + width * sin;
  const reach = length * 0.32;
  const cap = width * 1.4;
  const edge = `C ${start.x + sin * reach} ${start.y - cos * reach} ${left - sin * reach} ${top + cos * reach} ${left} ${top}
    C ${left + cap * sin} ${top - cap * cos} ${right + cap * sin} ${bottom - cap * cos} ${right} ${bottom}
    C ${right - sin * reach} ${bottom + cos * reach} ${end.x + sin * reach} ${end.y - cos * reach} ${end.x} ${end.y}`;
  return { start, end, edge, angle: (angle * 180) / Math.PI, length };
}

function Hand({ pose, paint }: { pose: Tip[]; paint: string }) {
  const highlight = useId();
  // Follow long reaches with the palm while the other fingers hover near home.
  const highest = Math.min(...pose.map((tip) => tip.y));
  const palmLift = Math.max(0, 74 - highest) * 0.47;
  const fingers = pose.slice(0, 4).map((tip, i) => outline(tip, i, palmLift));
  const { x, y, light } = pose[4];
  const first = fingers[0].start;
  const last = fingers[3].end;
  const thumb = `Q ${last.x - 10} ${Math.max(last.y + 15, y + 1)} ${x - 17} ${y - 10}
      C ${x + 3} ${y - 39} ${x + 36} ${y - 10} ${x + 15} ${y + 17}
      Q ${x + 2} ${y + 36} 314 292`;
  const contour = fingers
    .map(({ start, edge }, i) => {
      if (!i) return edge;
      const prev = fingers[i - 1].end;
      const web = Math.max(prev.y, start.y) + 11;
      return `C ${prev.x} ${web} ${start.x} ${web} ${start.x} ${start.y} ${edge}`;
    })
    .join(" ");
  const silhouette = `M112 350 C151 288 ${first.x - 7} 270 ${first.x} ${first.y}
    ${contour} ${thumb} Q268 327 262 350 Z`;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={highlight} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#ffaf23" stopOpacity=".38" />
          <stop offset="1" stopColor="#ffaf23" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={silhouette}
        fill={paint}
        stroke="white"
        strokeWidth="5"
        strokeOpacity=".65"
      />
      <path
        d={silhouette}
        fill="none"
        stroke="#176457"
        strokeWidth="2.3"
        strokeOpacity=".61"
      />
      {fingers.map(({ start, edge }, i) => (
        <path
          key={i}
          d={`M ${start.x} ${start.y} ${edge}`}
          opacity={pose[i].light}
          fill={`url(#${highlight})`}
          stroke="#bd600a"
          strokeWidth="3"
        />
      ))}
      <path
        d={`M ${last.x} ${last.y} ${thumb}`}
        opacity={light}
        fill={`url(#${highlight})`}
        stroke="#bd600a"
        strokeWidth="3"
      />
      {pose.map((tip, i) => (
        <g
          key={i}
          transform={`translate(${tip.x} ${tip.y}) rotate(${i === 4 ? 38 : fingers[i].angle})`}
        >
          {i < 4 && fingers[i].length > 60 && (
            <path
              d={`M-8 ${fingers[i].length * 0.48} q8 -4 16 0`}
              stroke="#23675e"
              strokeOpacity=".32"
              strokeWidth="1.8"
              fill="none"
            />
          )}
          <rect
            x="-11"
            y="-15"
            width="22"
            height="24"
            rx="8"
            fill="white"
            fillOpacity=".34"
            stroke="#317f71"
            strokeOpacity=".36"
            strokeWidth="1.5"
          />
          <circle
            cy="-26"
            r="5"
            fill="#b85400"
            stroke="white"
            strokeWidth="2"
            opacity={tip.light}
          />
        </g>
      ))}
    </g>
  );
}

export function KeyboardHands({ cue, centers }: Props) {
  const id = useId();
  const target = useMemo(
    () => [
      ...handPose({ centers, cue }, "left"),
      ...handPose({ centers, cue }, "right"),
    ],
    [centers, cue],
  );
  const pose = useReach(target, centers);
  const paint = `url(#${id})`;
  return (
    <svg
      className="keyboard-hands"
      aria-hidden="true"
      viewBox="0 -74.16 855 420.24"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#70dbc8" stopOpacity=".13" />
          <stop offset=".65" stopColor="#56bcaa" stopOpacity=".29" />
          <stop offset="1" stopColor="#3aa590" stopOpacity=".48" />
        </linearGradient>
      </defs>
      <Hand pose={pose.slice(0, 5)} paint={paint} />
      <g transform={`translate(${2 * centers.Space.x} 0) scale(-1 1)`}>
        <Hand pose={pose.slice(5)} paint={paint} />
      </g>
    </svg>
  );
}
