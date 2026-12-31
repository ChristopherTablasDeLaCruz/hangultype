import { useKoreanStory } from "./StoryLanguage";
import { Icon } from "../Icon";

export function KeyboardWarning({
  expected,
  onClose,
}: {
  expected?: string;
  onClose: () => void;
}) {
  const ko = useKoreanStory();
  return (
    <div className="warning">
      <p role="alert" id="hint">
        {ko
          ? "두벌식 한글로 전환한 다음 Backspace로 지우세요."
          : "Switch from English to Korean 2-Set. Press Backspace."}
        {!ko && expected && (
          <>
            {" "}
            Try{" "}
            {expected === " " ? "a space" : <span lang="ko">{expected}</span>}.
          </>
        )}
      </p>
      <button
        onClick={onClose}
        className="plain-button"
        aria-label={ko ? "알림 닫기" : "Close warning"}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
