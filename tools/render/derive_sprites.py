#!/usr/bin/env python3
"""Derive unique building (and pile) sprites from existing atlas frames.

The game loads `public/assets/sprites/{name}_{rot}.png` keyed by buildings.json.
New Stronghold buildings currently alias `sprite:` onto older art, so they look
identical. This script tints / scales copies so each building has its own atlas
key until Blender can render the real models.
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPRITE_DIR = ROOT / "public" / "assets" / "sprites"
JSON_PATH = SPRITE_DIR / "buildings.json"


def tint(src: Image.Image, rgb: tuple[int, int, int], amount: float) -> Image.Image:
    """Blend non-transparent pixels toward `rgb`."""
    img = src.convert("RGBA")
    px = img.load()
    r, g, b = rgb
    w, h = img.size
    for y in range(h):
        for x in range(w):
            pr, pg, pb, pa = px[x, y]
            if pa == 0:
                continue
            px[x, y] = (
                int(pr * (1 - amount) + r * amount),
                int(pg * (1 - amount) + g * amount),
                int(pb * (1 - amount) + b * amount),
                pa,
            )
    return img


def scale_img(src: Image.Image, factor: float) -> Image.Image:
    if abs(factor - 1.0) < 1e-3:
        return src
    w = max(1, int(round(src.width * factor)))
    h = max(1, int(round(src.height * factor)))
    return src.resize((w, h), Image.Resampling.LANCZOS)


# dest -> (source name, tint RGB, amount, scale, footprint)
# Order matters: a dest may be the source of a later dest.
DERIVE: list[tuple[str, str, tuple[int, int, int], float, float, list[int]]] = [
    # castle
    ("mercenary_post", "barracks", (170, 90, 45), 0.38, 1.0, [3, 3]),
    ("armoury", "mill", (90, 85, 70), 0.45, 1.0, [3, 3]),
    ("lookout_tower", "tower", (170, 155, 120), 0.32, 0.82, [2, 2]),
    ("round_tower", "keep", (140, 145, 155), 0.28, 0.92, [3, 3]),
    ("perimeter_turret", "tower", (130, 115, 95), 0.35, 0.48, [1, 1]),
    ("drawbridge", "gatehouse", (150, 100, 45), 0.42, 0.55, [1, 1]),
    ("oil_smelter", "pitch_rig", (35, 30, 28), 0.55, 1.0, [2, 2]),
    ("oil_pot", "pitch_ditch", (20, 12, 8), 0.65, 0.85, [1, 1]),
    ("engineers_guild", "barracks", (70, 95, 50), 0.40, 1.0, [3, 3]),
    ("tunnelers_guild", "quarry", (95, 65, 35), 0.40, 1.0, [3, 3]),
    ("stables", "hunter", (165, 125, 55), 0.40, 1.05, [3, 3]),
    ("dog_cage", "hunter", (85, 70, 50), 0.38, 0.72, [2, 2]),
    ("stairs", "wall", (150, 105, 60), 0.42, 1.0, [1, 1]),
    ("moat", "pitch_ditch", (25, 70, 130), 0.62, 1.0, [1, 1]),
    ("moat_undug", "pitch_ditch", (150, 125, 70), 0.50, 1.0, [1, 1]),
    ("killing_pit", "pitch_ditch", (50, 30, 20), 0.60, 1.0, [1, 1]),
    # town / religion / fear
    ("chapel", "hovel", (190, 180, 150), 0.40, 1.0, [2, 2]),
    ("church", "mill", (175, 170, 155), 0.38, 1.05, [3, 3]),
    ("cathedral", "keep", (195, 185, 150), 0.35, 1.0, [3, 3]),
    ("well", "ox_tether", (70, 110, 150), 0.45, 0.80, [2, 2]),
    ("water_pot", "well", (50, 130, 190), 0.50, 0.78, [1, 1]),
    ("apothecary", "bakery", (90, 140, 100), 0.40, 1.0, [2, 2]),
    ("garden", "apple_orchard", (70, 140, 70), 0.35, 0.85, [3, 3]),
    ("statue", "tower", (185, 180, 165), 0.45, 0.70, [2, 2]),
    ("gallows", "ox_tether", (70, 55, 45), 0.45, 0.80, [2, 2]),
    ("stocks", "ox_tether", (100, 80, 50), 0.40, 0.72, [2, 2]),
    ("dungeon", "keep", (70, 55, 50), 0.50, 0.62, [2, 2]),
    # these take a just-derived source
    ("maypole", "statue", (200, 55, 80), 0.50, 0.90, [2, 2]),
    ("dancing_bear", "hunter", (120, 75, 40), 0.42, 0.75, [2, 2]),
    ("pond", "pitch_ditch", (40, 110, 150), 0.58, 1.15, [3, 3]),
    ("shrine", "chapel", (190, 175, 130), 0.35, 0.48, [1, 1]),
    ("gibbet", "gallows", (80, 70, 55), 0.35, 0.62, [1, 1]),
    ("dunking_stool", "stocks", (60, 90, 140), 0.42, 1.05, [2, 2]),
    ("stretching_rack", "dungeon", (130, 45, 45), 0.40, 1.05, [2, 2]),
    ("burning_stake", "gallows", (190, 70, 25), 0.50, 0.70, [1, 1]),
    # industry
    ("fletcher", "woodcutter", (80, 120, 55), 0.38, 1.0, [2, 2]),
    ("poleturner", "woodcutter", (140, 95, 45), 0.38, 1.0, [2, 2]),
    ("blacksmith", "bakery", (40, 40, 45), 0.50, 1.0, [2, 2]),
    ("tanner", "slaughterhouse", (170, 130, 80), 0.40, 1.0, [2, 2]),
    ("armourer", "mill", (110, 110, 120), 0.42, 0.95, [2, 2]),
]


def write_frame(src_entry: dict, dest: str, colour: tuple[int, int, int],
                amount: float, factor: float, footprint: list[int]) -> dict | None:
    rot = src_entry["rotation"]
    src_path = SPRITE_DIR / f"{src_entry['name']}_{rot}.png"
    if not src_path.exists():
        print(f"missing file {src_path}")
        return None
    img = Image.open(src_path)
    img = tint(img, colour, amount)
    img = scale_img(img, factor)
    dest_path = SPRITE_DIR / f"{dest}_{rot}.png"
    img.save(dest_path)
    return {
        "name": dest,
        "rotation": rot,
        "width": img.width,
        "height": img.height,
        "anchor_x": round(src_entry["anchor_x"] * factor, 2),
        "anchor_y": round(src_entry["anchor_y"] * factor, 2),
        "footprint": footprint,
        "scale": src_entry.get("scale", 2),
    }


def main() -> None:
    original: list[dict] = json.loads(JSON_PATH.read_text())
    by_name: dict[str, list[dict]] = {}
    for e in original:
        by_name.setdefault(e["name"], []).append(e)

    drop = {row[0] for row in DERIVE}
    for level in (1, 2, 3):
        drop.update((f"pile_oil_{level}", f"pile_cows_{level}", f"pile_horses_{level}"))
    atlas = [e for e in original if e["name"] not in drop]
    added = 0

    for name, src_name, colour, amount, factor, footprint in DERIVE:
        srcs = by_name.get(src_name)
        if not srcs:
            print(f"skip {name}: missing source {src_name}")
            continue
        written: list[dict] = []
        for src in srcs:
            entry = write_frame(src, name, colour, amount, factor, footprint)
            if entry:
                atlas.append(entry)
                written.append(entry)
                added += 1
        if written:
            by_name[name] = written
            print(f"wrote {name} x{len(written)} from {src_name}")

    for level in (1, 2, 3):
        piles = [
            (f"pile_oil_{level}", f"pile_pitch_{level}", (25, 18, 10), 0.65),
            (f"pile_cows_{level}", f"pile_pigs_{level}", (185, 145, 90), 0.45),
            (f"pile_horses_{level}", f"pile_pigs_{level}", (95, 72, 48), 0.45),
        ]
        for dest, src_name, colour, amount in piles:
            srcs = by_name.get(src_name, [])
            if not srcs:
                print(f"skip {dest}: missing {src_name}")
                continue
            for src in srcs:
                entry = write_frame(src, dest, colour, amount, 1.0, [1, 1])
                if entry:
                    atlas.append(entry)
                    added += 1
            print(f"wrote {dest} x{len(srcs)} from {src_name}")

    JSON_PATH.write_text(json.dumps(atlas, indent=2) + "\n")
    print(f"done, {added} pngs, atlas names={len({e['name'] for e in atlas})}")


if __name__ == "__main__":
    main()
