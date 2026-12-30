"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { AccountPanel } from "@/components/AccountPanel";
import { Icon } from "@/components/Icon";
import { stories } from "@/utils/typing/stories";

export default function Writing() {
  const [free, setFree] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [confirm, setConfirm] = useState(false);
  return (
    <AccountPanel>
      <h1 className="botanical-title">Writing practice</h1>
      <p className="note">
        Practice at your own pace. These activities don’t save scores.
      </p>
      <div className="account-modes" role="group" aria-label="Writing mode">
        <button aria-pressed={!free} onClick={() => setFree(false)}>
          Stories
        </button>
        <button aria-pressed={free} onClick={() => setFree(true)}>
          Free typing
        </button>
      </div>
      {free ? (
        <>
          <label className="block text-left font-bold">
            Type in Korean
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
            HangulType doesn’t save or send this text. Leaving this page clears
            your draft.
          </p>
          <div className="actions">
            <span>{Array.from(text.normalize("NFC")).length} characters</span>
            {text &&
              (confirm ? (
                <>
                  <button
                    className="btn light"
                    onClick={() => setConfirm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      setText("");
                      setConfirm(false);
                      field.current?.focus();
                    }}
                  >
                    Erase draft
                  </button>
                </>
              ) : (
                <button
                  className="plain-button"
                  onClick={() => setConfirm(true)}
                >
                  Clear text…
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
              href={{ pathname: "/practice", query: { story: item.id } }}
            >
              <span>
                <strong>{item.title}</strong>
                <small lang="ko">{item.targetText.split(".")[0]}.</small>
              </span>
              <Icon name="arrow" />
            </Link>
          ))}
        </div>
      )}
      <Link className="plain-button" href="/lessons">
        Back to lessons
      </Link>
    </AccountPanel>
  );
}
