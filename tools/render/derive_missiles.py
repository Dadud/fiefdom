#!/usr/bin/env python3
"""Tiny missile, ladder and tunnel sprites that are not building aliases.

Arrows and stones have to be their own frames: tinting a hut does not read as
a flying bolt. Four camera rotations each, packed the same way as buildings.
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SPRITE_DIR = ROOT / "public" / "assets" / "sprites"
JSON_PATH = SPRITE_DIR / "buildings.json"


def entry(name: str, rot: int, img: Image.Image, ax: float, ay: float) -> dict:
    img.save(SPRITE_DIR / f"{name}_{rot}.png")
    return {
        "name": name,
        "rotation": rot,
        "width": img.width,
        "height": img.height,
        "anchor_x": round(ax, 2),
        "anchor_y": round(ay, 2),
        "footprint": [1, 1],
        "scale": 2,
    }


def arrow(rot: int) -> Image.Image:
    w, h = 28, 10
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((2, 4, 18, 6), fill=(90, 55, 25, 255))
    d.polygon([(18, 1), (27, 5), (18, 9)], fill=(70, 70, 70, 255))
    d.polygon([(2, 2), (2, 8), (0, 5)], fill=(180, 160, 90, 255))
    if rot % 2:
        img = img.transpose(Image.Transpose.ROTATE_90)
    return img


def bolt(rot: int) -> Image.Image:
    w, h = 22, 8
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((1, 3, 14, 5), fill=(40, 40, 45, 255))
    d.polygon([(14, 0), (21, 4), (14, 8)], fill=(80, 70, 50, 255))
    if rot % 2:
        img = img.transpose(Image.Transpose.ROTATE_90)
    return img


def stone(rot: int) -> Image.Image:
    img = Image.new("RGBA", (14, 14), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((1, 1, 12, 12), fill=(110, 100, 85, 255), outline=(70, 65, 55, 255))
    d.ellipse((3, 3, 7, 7), fill=(140, 130, 110, 180))
    return img


def ladder(rot: int) -> Image.Image:
    img = Image.new("RGBA", (18, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rail = (120, 80, 40, 255)
    d.rectangle((2, 1, 4, 42), fill=rail)
    d.rectangle((13, 1, 15, 42), fill=rail)
    for y in range(4, 40, 6):
        d.rectangle((2, y, 15, y + 2), fill=(140, 95, 50, 255))
    if rot in (1, 3):
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return img


def tunnel_dirt(rot: int) -> Image.Image:
    img = Image.new("RGBA", (28, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((1, 6, 26, 15), fill=(80, 55, 30, 255))
    d.ellipse((6, 2, 21, 12), fill=(100, 70, 40, 255))
    d.ellipse((10, 4, 16, 9), fill=(60, 40, 22, 255))
    return img


MAKERS = {
    "missile_arrow": (arrow, 14, 5),
    "missile_bolt": (bolt, 11, 4),
    "missile_stone": (stone, 7, 7),
    "siege_ladder": (ladder, 9, 42),
    "tunnel_dirt": (tunnel_dirt, 14, 14),
}


def main() -> None:
    atlas: list[dict] = json.loads(JSON_PATH.read_text())
    drop = set(MAKERS)
    atlas = [e for e in atlas if e["name"] not in drop]
    added = 0
    for name, (fn, ax, ay) in MAKERS.items():
        for rot in range(4):
            img = fn(rot)
            # After a 90-degree rotate the arrow's size swaps; recompute anchor.
            atlas.append(entry(name, rot, img, img.width * (ax / max(fn(0).width, 1)),
                               img.height * (ay / max(fn(0).height, 1))))
            added += 1
        print(f"wrote {name} x4")
    JSON_PATH.write_text(json.dumps(atlas, indent=2) + "\n")
    print(f"done, {added} missile/ladder pngs")


if __name__ == "__main__":
    main()
