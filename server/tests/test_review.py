from app.curriculum import ROOT, read_rows, strokes
from app.review import BANK, drill, generate


def test_every_target_is_bounded_and_reproducible():
    known = set().union(
        *(strokes(r["content_json"]["targetText"]) for r in read_rows(ROOT / "v2.csv"))
    )
    assert set(BANK) == known
    for key in known:
        for seed in range(8):
            item = generate(key, known, seed)
            assert item and drill(item["id"]) == item
            assert len(item["targetText"]) <= 35
            assert strokes(item["targetText"]).count(key) >= 2
            assert set(strokes(item["targetText"])) <= known


def test_no_unseen_letters_or_unbounded_ids():
    assert generate("ㄲ", {"ㄲ"}, 0)["targetText"] == "ㄲ ㄲ"
    assert generate("ㄲ", {"ㄱ"}, 0) is None
    assert generate("ㄲ", set("ㄲㅏㅗㅣ"), 1) != generate("ㄲ", set("ㄲㅏㅗㅣ"), 0)
    assert not any(drill(s) for s in ["x", "r1-ffff-00", "r1-21-77", "r1-3132-000"])
