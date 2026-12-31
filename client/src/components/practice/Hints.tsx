import { useKoreanStory } from "./StoryLanguage";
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
  const ko = useKoreanStory();
  return (
    <label className="hint-setting">
      {ko ? "타자 힌트" : "Typing hints"}
      <select
        value={mode}
        onChange={(event) => change(event.target.value as HintMode)}
      >
        <option value="full">{ko ? "키와 손가락" : "Keys & fingers"}</option>
        <option value="fade">{ko ? "점차 줄이기" : "Fade as I type"}</option>
        <option value="keys">{ko ? "키만 보기" : "Keys only"}</option>
        <option value="request">{ko ? "요청할 때" : "On request"}</option>
        <option value="off">{ko ? "끄기" : "Off"}</option>
      </select>
    </label>
  );
}

export function HomeRow() {
  const ko = useKoreanStory();
  return (
    <details className="home-row">
      <summary>
        {ko ? "손가락은 어디에 놓나요?" : "Where do my fingers go?"}
      </summary>
      <p>
        {ko
          ? "두 검지를 F와 J의 돌기에 놓고 나머지 손가락을 나란히 올리세요."
          : "Rest your index fingers on the raised marks at F and J. Let the other fingers settle beside them."}
      </p>
      <div className="hands">
        {["ASDF", "JKL;"].map((keys, i) => (
          <div key={keys}>
            <strong>
              {ko ? (i ? "오른손" : "왼손") : i ? "Right hand" : "Left hand"}
            </strong>
            <div>
              {[...keys].map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </div>
            <small>
              {ko
                ? i
                  ? "검지 → 새끼손가락"
                  : "새끼손가락 → 검지"
                : i
                  ? "Index → pinky"
                  : "Pinky → index"}
            </small>
          </div>
        ))}
      </div>
      <p>
        {ko ? (
          "엄지로 스페이스바를 누르세요. D(ㅇ), K(ㅏ)를 차례로 눌러 아를 입력해 보세요."
        ) : (
          <>
            Use a thumb for Space. Try D (<span lang="ko">ㅇ</span>) then K (
            <span lang="ko">ㅏ</span>) to build <span lang="ko">아</span>.
          </>
        )}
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
