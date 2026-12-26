#!/usr/bin/env python3
"""Slice a 2x2 collage image into separate WebP tiles for UFR 3-Style pairs.

Grid rule (50% x 50%):
  top-left     -> slot 1 ({s1}/{slug}_1.webp)
  top-right    -> slot 2 ({s1}/{slug}_2.webp)
  bottom-left  -> slot 3 ({s1}/{slug}_3.webp)
  bottom-right -> slot 4 ({s1}/{slug}_4.webp)  [skipped for DFR_LDF]

Usage examples:
  python3 scripts/slice_collage.py raw/UBL_UBR.png UBL_UBR --save-collage
  python3 scripts/slice_collage.py raw/DFR_LDF.png DFR_LDF --tile-size 512 --quality 80
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from PIL import Image

ASCII_SLUG_RE = re.compile(r"^[A-Z]{3}_[A-Z]{3}$")
THREE_SLOT_SLUGS = {"DFR_LDF"}  # Pair УШ intentionally has 3 mnemonics only


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Slice a 2x2 collage image into WebP tiles (slots 1..4, or 1..3 for DFR_LDF)."
    )
    parser.add_argument("input", type=Path, help="Path to source 2x2 collage image (PNG/JPG/WebP).")
    parser.add_argument("slug", type=str, help="ASCII pair slug, e.g. UBL_UBR or DFR_LDF.")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("public/images"),
        help="Root output directory for images (default: public/images).",
    )
    parser.add_argument(
        "--tile-size",
        type=int,
        default=512,
        help="Max width/height in pixels for each output tile (default: 512, 0 keeps original).",
    )
    parser.add_argument(
        "--collage-size",
        type=int,
        default=1024,
        help="Max width/height in pixels when saving the collage WebP (default: 1024, 0 keeps original).",
    )
    parser.add_argument(
        "--quality",
        type=int,
        default=82,
        help="WebP quality 1..100 for tiles (default: 82).",
    )
    parser.add_argument(
        "--collage-quality",
        type=int,
        default=80,
        help="WebP quality 1..100 for collage (default: 80).",
    )
    parser.add_argument(
        "--trim-px",
        type=int,
        default=0,
        help="Optional pixels to trim inward from each tile edge to remove thick grid divider lines (default: 0).",
    )
    parser.add_argument(
        "--save-collage",
        action="store_true",
        help="Also save optimized full collage to {out}/collages/{s1}/{slug}.webp.",
    )
    return parser.parse_args()


def resize_if_needed(img: Image.Image, max_size: int) -> Image.Image:
    if max_size <= 0:
        return img
    w, h = img.size
    if max(w, h) <= max_size:
        return img
    copy = img.copy()
    copy.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    return copy


def save_webp(img: Image.Image, path: Path, quality: int) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="WEBP", quality=quality, method=6)
    return path.stat().st_size


def slice_collage(
    input_path: Path,
    slug: str,
    out_dir: Path,
    tile_size: int = 512,
    collage_size: int = 1024,
    quality: int = 82,
    collage_quality: int = 80,
    trim_px: int = 0,
    save_collage_flag: bool = False,
) -> list[tuple[Path, int]]:
    if not slug.isascii() or not ASCII_SLUG_RE.match(slug):
        raise ValueError(f"Invalid ASCII slug '{slug}'. Expected format like UBL_UBR.")
    if not input_path.is_file():
        raise FileNotFoundError(f"Input image not found: {input_path}")
    if not (1 <= quality <= 100) or not (1 <= collage_quality <= 100):
        raise ValueError("WebP quality must be between 1 and 100.")

    s1 = slug.split("_", 1)[0]
    slot_count = 3 if slug in THREE_SLOT_SLUGS else 4

    with Image.open(input_path) as raw:
        img = raw.convert("RGB")

    w, h = img.size
    mid_x = w // 2
    mid_y = h // 2

    quadrants = [
        (1, (0, 0, mid_x, mid_y)),       # top-left
        (2, (mid_x, 0, w, mid_y)),       # top-right
        (3, (0, mid_y, mid_x, h)),       # bottom-left
        (4, (mid_x, mid_y, w, h)),       # bottom-right
    ]

    results: list[tuple[Path, int]] = []

    if save_collage_flag:
        collage_out = out_dir / "collages" / s1 / f"{slug}.webp"
        collage_img = resize_if_needed(img, collage_size)
        size_bytes = save_webp(collage_img, collage_out, collage_quality)
        results.append((collage_out, size_bytes))

    for slot, (x0, y0, x1, y1) in quadrants[:slot_count]:
        if trim_px > 0:
            if (x1 - x0) <= 2 * trim_px or (y1 - y0) <= 2 * trim_px:
                raise ValueError(f"trim_px ({trim_px}) is too large for tile size {x1 - x0}x{y1 - y0}.")
            box = (x0 + trim_px, y0 + trim_px, x1 - trim_px, y1 - trim_px)
        else:
            box = (x0, y0, x1, y1)

        tile = img.crop(box)
        tile = resize_if_needed(tile, tile_size)
        tile_out = out_dir / s1 / f"{slug}_{slot}.webp"
        size_bytes = save_webp(tile, tile_out, quality)
        results.append((tile_out, size_bytes))

    return results


def main() -> int:
    args = parse_args()
    outputs = slice_collage(
        input_path=args.input,
        slug=args.slug,
        out_dir=args.out,
        tile_size=args.tile_size,
        collage_size=args.collage_size,
        quality=args.quality,
        collage_quality=args.collage_quality,
        trim_px=args.trim_px,
        save_collage_flag=args.save_collage,
    )
    print(f"Sliced {args.input} -> {len(outputs)} WebP file(s) for {args.slug}:")
    for path, size_bytes in outputs:
        print(f"  {path} ({size_bytes / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        raise SystemExit(1)
