import Link from "next/link";
import { warmups } from "@/utils/typing/warmups";
import { Icon } from "./Icon";

export function Warmups() {
  return (
    <section className="warmups" aria-labelledby="warm-title">
      <h2 id="warm-title">Quick warm-ups</h2>
      <div className="choices">
        {warmups.map(({ id, title, targetText }) => (
          <Link
            key={id}
            href={{ pathname: "/practice", query: { warmup: id } }}
            className="choice"
          >
            <span className="sample" lang="ko">
              {targetText}
            </span>
            <span>{title}</span>
            <Icon name="arrow" />
          </Link>
        ))}
      </div>
    </section>
  );
}
