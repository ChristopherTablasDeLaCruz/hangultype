import { Icon } from "../Icon";

export function KeyboardWarning({
  expected,
  onClose,
}: {
  expected?: string;
  onClose: () => void;
}) {
  return (
    <div className="warning">
      <p role="alert" id="hint">
        Switch from English to Korean 2-Set. Press Backspace.
        {expected && (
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
        aria-label="Close warning"
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
