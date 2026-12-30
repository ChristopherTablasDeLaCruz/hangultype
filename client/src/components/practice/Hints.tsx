export type HintMode = "full" | "keys" | "request" | "off" | "fade";
export function effectiveHints(
  mode: HintMode,
  done: number,
  total: number,
): Exclude<HintMode, "fade"> {
  if (mode !== "fade") return mode;
  return done * 3 < total ? "full" : done * 3 < 2 * total ? "keys" : "request";
}
export function HintSettings({
  mode,
  change,
}: {
  mode: HintMode;
  change: (mode: HintMode) => void;
}) {
  return (
    <label className="hint-setting">
      Typing hints
      <select
        value={mode}
        onChange={(event) => change(event.target.value as HintMode)}
      >
        <option value="full">Keys & fingers</option>
        <option value="fade">Fade as I type</option>
        <option value="keys">Keys only</option>
        <option value="request">On request</option>
        <option value="off">Off</option>
      </select>
    </label>
  );
}

export function HomeRow() {
  return (
    <details className="home-row">
      <summary>Where do my fingers go?</summary>
      <p>
        Rest your index fingers on the raised marks at F and J. Let the other
        fingers settle beside them.
      </p>
      <div className="hands">
        {["ASDF", "JKL;"].map((keys, i) => (
          <div key={keys}>
            <strong>{i ? "Right hand" : "Left hand"}</strong>
            <div>
              {[...keys].map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </div>
            <small>{i ? "Index → pinky" : "Pinky → index"}</small>
          </div>
        ))}
      </div>
      <p>
        Use a thumb for Space. Try D (<span lang="ko">ㅇ</span>) then K (
        <span lang="ko">ㅏ</span>) to build <span lang="ko">아</span>.
      </p>
    </details>
  );
}

export function GuidanceStatus({
  mode,
  used,
}: {
  mode: HintMode;
  used: boolean;
}) {
  if (mode === "full" || mode === "keys") return null;
  return (
    <p className="note text-center" role="status">
      {used
        ? "Guided attempt · You’ve seen help. Start a new attempt with hints off for independent practice."
        : "Independent practice · Using a hint or Keyboard help makes this attempt guided."}
    </p>
  );
}
