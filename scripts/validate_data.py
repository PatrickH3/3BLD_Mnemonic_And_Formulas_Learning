#!/usr/bin/env python3
"""Validate read-only source dataset pairs-y2awmo.json."""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "pairs-y2awmo.json"


def validate(path: Path) -> None:
    if not path.is_file():
        raise AssertionError(f"Missing data file: {path}")

    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)

    assert set(data.keys()) == {"meta", "corners", "letters", "pairs"}, f"Unexpected keys: {list(data.keys())}"

    corners = data["corners"]
    letters = data["letters"]
    pairs = data["pairs"]

    assert len(corners) == 8, f"Expected 8 corners, got {len(corners)}"
    assert len(letters) == 21, f"Expected 21 letters, got {len(letters)}"
    assert len(pairs) == 378, f"Expected 378 pairs, got {len(pairs)}"

    slugs = [p["slug"] for p in pairs]
    assert len(set(slugs)) == 378, f"Duplicate slugs found: {len(slugs) - len(set(slugs))}"

    ids = [p["id"] for p in pairs]
    assert len(set(ids)) == 378 and min(ids) == 1 and max(ids) == 378, "IDs must be unique 1..378"

    for letter_obj in letters:
        cnt = sum(1 for p in pairs if p["l1"] == letter_obj["letter"])
        assert cnt == letter_obj["pairCount"] == 18, (
            f"Letter {letter_obj['letter']} has {cnt} pairs (expected 18)"
        )
        assert letter_obj["sticker"].isascii() and letter_obj["folder"].isascii()

    total_mnemonics = 0
    kinds: Counter[str] = Counter()
    alg_types: Counter[str] = Counter()
    alpha_gap_notes = 0

    for p in pairs:
        slug = p["slug"]
        assert slug.isascii() and p["s1"].isascii() and p["s2"].isascii(), f"Non-ASCII slug/sticker: {slug}"
        assert p["collageImage"] == f"images/collages/{p['s1']}/{slug}.webp"
        assert p["collageImage"].isascii()
        assert isinstance(p["formula"], str) and p["formula"].strip(), f"Empty formula for {slug}"
        assert p["algType"] in ("commutator", "algorithm"), f"Invalid algType for {slug}: {p['algType']}"
        alg_types[p["algType"]] += 1

        mnemonics = p["mnemonics"]
        expected_slots = [1, 2, 3] if slug == "DFR_LDF" else [1, 2, 3, 4]
        actual_slots = [m["slot"] for m in mnemonics]
        assert actual_slots == expected_slots, f"Unexpected slots for {p['pair']} ({slug}): {actual_slots}"

        for m in mnemonics:
            total_mnemonics += 1
            kinds[m["kind"]] += 1
            text = m["text"]
            hi = m["highlightIndices"]
            assert isinstance(text, str) and text.strip()
            assert len(hi) == 2 and 0 <= hi[0] < hi[1] < len(text), (
                f"Bad highlightIndices for {slug} slot {m['slot']}: {text!r} {hi}"
            )
            raw_gap = hi[1] - hi[0] - 1
            alpha_gap = sum(1 for ch in text[hi[0] + 1 : hi[1]] if ch.isalpha())
            if m["gap"] != raw_gap:
                assert m["gap"] == alpha_gap, (
                    f"Unexpected gap for {slug} slot {m['slot']}: gap={m['gap']}, raw={raw_gap}, alpha={alpha_gap}"
                )
                alpha_gap_notes += 1

            expected_img = f"images/{p['s1']}/{slug}_{m['slot']}.webp"
            assert m["image"] == expected_img and m["image"].isascii(), f"Bad image path: {m['image']}"
            if m["kind"] == "character":
                assert m.get("description") and m.get("category"), f"Missing character meta for {slug}"

    assert total_mnemonics == 1511, f"Expected 1511 mnemonics, got {total_mnemonics}"
    assert kinds["word"] == 1134 and kinds["character"] == 377, f"Unexpected kinds: {dict(kinds)}"

    print(
        f"OK: {len(corners)} corners, {len(letters)} letters, {len(pairs)} pairs, "
        f"{total_mnemonics} mnemonics ({kinds['word']} words, {kinds['character']} characters). "
        f"algTypes={dict(alg_types)}. DFR_LDF slots=3. Unique ASCII slugs=378. "
        f"alpha-only gap entries={alpha_gap_notes}."
    )


def validate_edges(path: Path) -> None:
    if not path.is_file():
        raise AssertionError(f"Missing data file: {path}")
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    assert set(data.keys()) == {"meta", "edges", "letters", "pairs"}, f"Unexpected edge keys: {list(data.keys())}"
    letters = data["letters"]
    pairs = data["pairs"]
    assert len(data["edges"]) == 12, f"Expected 12 edge pieces, got {len(data['edges'])}"
    assert len(letters) == 22, f"Expected 22 edge letters, got {len(letters)}"
    assert len(pairs) == 440, f"Expected 440 edge pairs, got {len(pairs)}"
    ids = [p["id"] for p in pairs]
    slugs = [p["slug"] for p in pairs]
    names = [p["pair"] for p in pairs]
    assert len(set(ids)) == 440 and min(ids) == 1 and max(ids) == 440, "Edge IDs must be unique 1..440"
    assert len(set(slugs)) == 440 and len(set(names)) == 440, "Duplicate edge slugs or pair names"
    total = 0
    for letter_obj in letters:
        cnt = sum(1 for p in pairs if p["l1"] == letter_obj["letter"])
        assert cnt == letter_obj["pairCount"] == 20, f"Edge letter {letter_obj['letter']} has {cnt} pairs"
        total += cnt
    assert total == 440
    mnemonics = 0
    for p in pairs:
        expected = 3 if p["pair"] == "УШ" else 4
        assert len(p["mnemonics"]) == expected, f"{p['pair']} has {len(p['mnemonics'])} mnemonics"
        assert p["formula"].strip() and p["slug"].isascii(), f"Bad formula or slug for {p['pair']}"
        assert "images/" in p["collageImage"] and p["collageImage"].isascii()
        for m in p["mnemonics"]:
            hi = m["highlightIndices"]
            text = m["text"]
            assert len(hi) == 2 and 0 <= hi[0] < hi[1] < len(text), f"Bad highlights for {p['pair']}: {text!r}"
            folded = text.casefold()
            assert folded[hi[0]] == p["l1"].casefold(), f"First letter mismatch {p['pair']}: {text!r}"
            assert folded[hi[1]] == p["l2"].casefold(), f"Second letter mismatch {p['pair']}: {text!r}"
            mnemonics += 1
    assert mnemonics == 1759, f"Expected 1759 edge mnemonics, got {mnemonics}"
    print(f"OK edges: 22 letters, 440 pairs, {mnemonics} mnemonics.")


if __name__ == "__main__":
    try:
        validate(DATA_PATH)
        validate_edges(DATA_PATH.parent / "pairs-uf-edges.json")
    except AssertionError as exc:
        print(f"VALIDATION FAILED: {exc}", file=sys.stderr)
        raise SystemExit(1)
