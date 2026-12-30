"""Offline v2 curriculum validation and import preview. Never connects to a DB."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from unicodedata import normalize

from .models import LessonResponse

ROOT = Path(__file__).resolve().parents[2] / "curriculum"
PHASES = ("foundation", "syllables", "words", "sentences", "advanced")
INITIAL = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
MEDIAL = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
FINAL = "_ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"
EXPAND = str.maketrans(
    dict(
        zip(
            "ㅘㅙㅚㅝㅞㅟㅢㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ",
            "ㅗㅏ ㅗㅐ ㅗㅣ ㅜㅓ ㅜㅔ ㅜㅣ ㅡㅣ ㄱㅅ ㄴㅈ ㄴㅎ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅂㅅ".split(),
            strict=True,
        )
    )
)


def strokes(text: str, *, strict: bool = True) -> str:
    parts = []
    for char in normalize("NFC", text):
        n = ord(char) - 0xAC00
        if 0 <= n < 11172:
            parts.append(INITIAL[n // 588] + MEDIAL[n // 28 % 21])
            if n % 28:
                parts.append(FINAL[n % 28])
        elif 0x1100 <= ord(char) <= 0x1112:
            parts.append(INITIAL[ord(char) - 0x1100])
        elif 0x1161 <= ord(char) <= 0x1175:
            parts.append(MEDIAL[ord(char) - 0x1161])
        elif 0x11A8 <= ord(char) <= 0x11C2:
            parts.append(FINAL[ord(char) - 0x11A7])
        elif not strict:
            parts.append(" " if char.isspace() else char)
        elif char in INITIAL + MEDIAL + FINAL[1:] + ' 0123456789.,?!":-()%':
            parts.append(char)
        else:
            raise ValueError(f"unsupported character {char!r}")
    return "".join(parts).translate(EXPAND)


def read_rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = []
        for i, row in enumerate(csv.DictReader(source), 2):
            try:
                row["content_json"] = json.loads(row["content_json"])
                rows.append(LessonResponse.model_validate(row).model_dump())
            except (KeyError, ValueError, TypeError) as exc:
                raise ValueError(f"{path}:{i}: {exc}") from exc
        return rows


def validate(rows: list[dict], plan: dict) -> dict:
    introduced = plan["introductions"]
    known = set(plan["known"])
    previous = (1, 1, 0)
    difficulty = 1
    resets = set()
    hashes = {}
    units = set()
    for index, row in enumerate(rows):
        lesson = LessonResponse.model_validate(row)
        name = lesson.id
        phase, unit, number = previous
        position = PHASES.index(lesson.phase) + 1, lesson.unit, lesson.lesson_number
        if (
            name != ".".join(map(str, position))
            or index != lesson.order_index
            or position
            not in {(phase, unit, number + 1), (phase, unit + 1, 1), (phase + 1, 1, 1)}
            or (not index and position != (1, 1, 1))
        ):
            raise ValueError(f"{name}: invalid ID or ordering after {previous}")
        units.add(name.rsplit(".", 1)[0])
        previous = position
        if lesson.difficulty < difficulty:
            resets.add(name)
        if lesson.difficulty < difficulty and name not in plan["difficultyResets"]:
            raise ValueError(f"{name}: unexpected difficulty decrease")
        difficulty = lesson.difficulty
        content = lesson.content_json
        target = content["targetText"]
        if (
            not lesson.title.strip()
            or not isinstance(content.get("instructions"), str)
            or not content["instructions"].strip()
        ):
            raise ValueError(f"{name}: missing title or instructions")
        if target != normalize("NFC", target.strip()):
            raise ValueError(f"{name}: use trimmed NFC text")
        try:
            sequence = strokes(target)
        except ValueError as exc:
            raise ValueError(f"{name}: {exc}") from exc
        for field in ("focusKeys", "reviewKeys"):
            keys = content.get(field)
            if (
                not isinstance(keys, list)
                or not all(isinstance(k, str) and len(k) == 1 for k in keys)
                or len(set(keys)) != len(keys)
            ):
                raise ValueError(f"{name}: invalid {field}")
        focus, review = set(content["focusKeys"]), set(content["reviewKeys"])
        mismatch = (focus | review) ^ set(sequence)
        if mismatch or focus & review:
            raise ValueError(
                f"{name}: check focusKeys/reviewKeys {sorted(mismatch | (focus & review))}"
            )
        declared = introduced.get(name, "")
        if not isinstance(declared, str) or len(set(declared)) != len(declared):
            raise ValueError(f"{name}: invalid or duplicate introduction")
        new = set(declared)
        if new != set(sequence) - known or not new <= focus:
            raise ValueError(
                f"{name}: check introduction order, expected new {sorted(new)}, found {sorted(set(sequence) - known)}"
            )
        known.update(new)
        hashes[name] = hashlib.sha256(sequence.encode()).hexdigest()
    if not rows or set(introduced) - hashes.keys():
        raise ValueError("Missing introductions or empty curriculum")
    if sorted(resets) != sorted(plan["difficultyResets"]):
        raise ValueError("Remove stale or duplicate difficulty resets")
    titles = plan["unitTitles"]
    if units != titles.keys() or any(
        not isinstance(t, str) or not t.strip() for t in titles.values()
    ):
        raise ValueError("Provide one nonempty unit title for each phase and unit")
    encoded = json.dumps([plan, rows], sort_keys=True, ensure_ascii=False).encode()
    return {
        "version": plan["version"],
        "sha256": hashlib.sha256(encoded).hexdigest(),
        "strokes": hashes,
    }


def preview(rows: list[dict], existing: list[dict]) -> dict:
    old = {row["id"]: row for row in existing}
    result: dict[str, list[str]] = {
        "add": [],
        "unchanged": [],
        "metadata": [],
        "needs_revision": [],
    }
    for row in rows:
        name = row["id"]
        prior = old.pop(name, None)
        if prior is None:
            action = "add"
        elif prior == row:
            action = "unchanged"
        elif any(
            prior["content_json"].get(k) != row["content_json"].get(k)
            for k in ("targetText", "focusKeys", "reviewKeys")
        ):
            action = "needs_revision"
        else:
            action = "metadata"
        result[action].append(name)
    return {**result, "retain": sorted(old)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--against", type=Path, help="CSV export of existing lessons")
    parser.add_argument("--write-manifest", action="store_true")
    args = parser.parse_args()
    rows = read_rows(ROOT / "v2.csv")
    manifest = validate(rows, json.loads((ROOT / "progression.json").read_text()))
    path = ROOT / "manifest.json"
    if args.write_manifest:
        path.write_text(json.dumps(manifest, indent=2) + "\n")
    elif manifest != json.loads(path.read_text()):
        raise SystemExit(
            "Manifest changed. Review and version the candidate before regenerating."
        )
    print(manifest["version"], len(rows), manifest["sha256"])
    if args.against:
        print(json.dumps(preview(rows, read_rows(args.against)), indent=2))
