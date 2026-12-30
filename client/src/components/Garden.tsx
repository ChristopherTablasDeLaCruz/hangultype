import Link from "next/link";
import { KeyboardHelp } from "./KeyboardHelp";
import { Icon } from "./Icon";

export function GardenHeader({
  children,
  onHelpDismiss,
  catalog = false,
}: {
  children?: React.ReactNode;
  onHelpDismiss?: () => void;
  catalog?: boolean;
}) {
  return (
    <header className="garden-header">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <nav aria-label="Main">
        <Link href="/" className="brand" aria-label="HangulType home">
          <span className="brand-mark" aria-hidden="true" lang="ko">
            한
          </span>
          <span>
            Hangul<span>Type</span>
          </span>
        </Link>
        {!catalog && (
          <Link href="/lessons" aria-label="Lessons" className="nav-item">
            <Icon name="book" />
            <span>Lessons</span>
          </Link>
        )}
        <KeyboardHelp compact onDismiss={onHelpDismiss} />
        {children}
      </nav>
    </header>
  );
}

export function Garden({ celebrate = false }: { celebrate?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={celebrate ? "scenery celebrate" : "scenery"}
    >
      <div className="hills" />
      <div className="tree left-tree" />
      <div className="tree right-tree" />
      <div className="monkey left-monkey" />
      <div className="monkey right-monkey" />
      <div className="flowers" />
    </div>
  );
}
