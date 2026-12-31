"use client";
import { messages } from "./messages";
import Link from "next/link";
import { useRef, useState, useEffect } from "react";
import { AccountPanel } from "@/components/AccountPanel";
import { Icon } from "@/components/Icon";
import { stories } from "@/utils/typing/stories";

export default function Writing() {
  const [lang, setLang] = useState<"en" | "ko">("en");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("lang") === "ko")
      setLang("ko");
  }, []);
  function switchLanguage(next: "en" | "ko") {
    setLang(next);
    window.history.replaceState(
      null,
      "",
      next === "ko" ? "/write?lang=ko" : "/write",
    );
  }
  const t = messages[lang];
  const [free, setFree] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [confirm, setConfirm] = useState(false);
  return (
    <AccountPanel>
      <div className="writing" lang={lang}>
        <div
          role="group"
          className="language-switch"
          aria-label={lang === "en" ? "Writing language" : "글쓰기 화면 언어"}
        >
          <button
            lang="en"
            aria-pressed={lang === "en"}
            onClick={() => switchLanguage("en")}
          >
            English
          </button>
          <button
            lang="ko"
            aria-pressed={lang === "ko"}
            onClick={() => switchLanguage("ko")}
          >
            한국어
          </button>
        </div>
        <h1 className="botanical-title">{t.title}</h1>
        <p className="note">{t.note}</p>
        <div className="account-modes" role="group" aria-label={t.mode}>
          <button aria-pressed={!free} onClick={() => setFree(false)}>
            {t.stories}
          </button>
          <button aria-pressed={free} onClick={() => setFree(true)}>
            {t.free}
          </button>
        </div>
        {free ? (
          <>
            <label className="block text-left font-bold">
              {t.prompt}
              <textarea
                ref={field}
                lang="ko"
                rows={5}
                maxLength={5000}
                className="field mt-2 text-xl font-medium resize-y"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                value={text}
                onChange={(e) => {
                  setConfirm(false);
                  setText(e.target.value);
                }}
                aria-describedby="privacy"
              />
            </label>
            <p className="note" id="privacy">
              {t.privacy}
            </p>
            <div className="actions">
              <span>{t.count(Array.from(text.normalize("NFC")).length)}</span>
              {text &&
                (confirm ? (
                  <>
                    <button
                      className="btn light"
                      onClick={() => setConfirm(false)}
                    >
                      {t.cancel}
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        setText("");
                        setConfirm(false);
                        field.current?.focus();
                      }}
                    >
                      {t.erase}
                    </button>
                  </>
                ) : (
                  <button
                    className="plain-button"
                    onClick={() => setConfirm(true)}
                  >
                    {t.clear}
                  </button>
                ))}
            </div>
          </>
        ) : (
          <div className="grid gap-3">
            {stories.map((item) => (
              <Link
                className="passage-link"
                key={item.id}
                href={{
                  pathname: "/practice",
                  query: { story: item.id, lang },
                }}
              >
                <span>
                  <strong>{t.titles[item.id] ?? item.title}</strong>
                  <small lang="ko">{item.targetText.split(".")[0]}.</small>
                </span>
                <Icon name="arrow" />
              </Link>
            ))}
          </div>
        )}
        <Link className="plain-button" href="/lessons">
          {t.back}
        </Link>
      </div>
    </AccountPanel>
  );
}
