#!/usr/bin/env python3
"""Build the Playground artwork gallery from the art/ folder.

Add or remove images in art/ (nested folders are fine), re-run this, and the
gallery updates itself — no markup changes needed.

    python tools/build-gallery.py

It scans art/ recursively, skips anything that isn't real artwork, and writes:

    assets/gallery/thumb/artwork-NN.jpg   gallery-sized, lazy-loaded
    assets/gallery/full/artwork-NN.jpg    full view, loaded only in the lightbox
    assets/gallery/gallery-data.js        window.ART_GALLERY = [...]

Descriptions come from the optional art/descriptions.json sidecar so that
hand-written alt text survives a rebuild.

Requires: Pillow  (python -m pip install Pillow)
"""

import hashlib
import json
import os
import re
import sys

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is required:  python -m pip install Pillow")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art")
OUT = os.path.join(ROOT, "assets", "gallery")
SIDECAR = os.path.join(SRC, "descriptions.json")

EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif")

THUMB_W = 900        # gallery column is ~430px at most, so this stays crisp on 2x
FULL_MAX = 2000      # lightbox
THUMB_Q = 82
FULL_Q = 88

MIN_PIXELS = 200 * 200   # thumbnails/icons are not artwork
MIN_BYTES = 12 * 1024

# Names that are never artwork, however they arrive in the folder.
SKIP_PATTERNS = [
    r"^\.",                       # hidden / system
    r"^readme",
    r"^thumbs\.db$",
    r"^desktop\.ini$",
    r"screenshot",
    r"^gemini_generated",         # the chibi persona source images
    r"thinking-amrutha", r"artist-amrutha",
    r"^cover\b", r"^page-\d+",    # Lumora case-study renders
    r"^favicon",
    r"^professional picture",
]

# Filenames that carry no human title — device exports, hashes, chat dumps.
NO_TITLE_PATTERNS = [
    r"^whatsapp[ _-]image",
    r"^img[ _-]?\d",
    r"^image[ _-]?\d*$",
    r"^photo[ _-]?\d",
    r"^screenshot",
    r"^dsc[ _-]?\d",
    r"^\d{6,}$",                  # 1000016169
    r"^[0-9a-f]{16,}$",           # saved-from-web hashes
    r"^\d+_\d{8}_\d+",            # 1_20250715_202103_0000
]


def skipped(name):
    low = name.lower()
    return any(re.search(p, low) for p in SKIP_PATTERNS)


def title_from(name):
    """Clean display title from a filename, or None when it carries no title.

    Deliberately conservative: it will not invent a title for a device export.
    """
    stem = os.path.splitext(name)[0]
    low = stem.lower()
    if any(re.search(p, low) for p in NO_TITLE_PATTERNS):
        return None
    words = re.split(r"[\s_\-]+", stem)
    drop = {"final", "finished", "done", "copy", "edit", "edited", "art",
            "artwork", "drawing", "sketch", "v1", "v2", "hd", "new", "小"}
    keep = [w for w in words
            if w and w.lower() not in drop and not re.fullmatch(r"[\d()]+", w)]
    if not keep:
        return None
    out = " ".join(keep).strip(" -_()")
    if len(out) < 2 or len(out) > 48:
        return None
    return out[:1].upper() + out[1:]


def collect():
    found, seen_hashes = [], {}
    for dirpath, dirnames, filenames in os.walk(SRC):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for fn in sorted(filenames):
            if not fn.lower().endswith(EXTS) or skipped(fn):
                continue
            path = os.path.join(dirpath, fn)
            try:
                if os.path.getsize(path) < MIN_BYTES:
                    print(f"  skip (too small)  {fn}")
                    continue
                with Image.open(path) as probe:
                    probe.verify()                    # catches truncated files
                with Image.open(path) as probe:
                    w, h = probe.size
            except Exception as e:
                print(f"  skip (unreadable) {fn}: {e}")
                continue
            if w * h < MIN_PIXELS:
                print(f"  skip (tiny {w}x{h}) {fn}")
                continue
            with open(path, "rb") as fh:
                digest = hashlib.md5(fh.read()).hexdigest()
            if digest in seen_hashes:
                print(f"  skip (duplicate of {seen_hashes[digest]}) {fn}")
                continue
            seen_hashes[digest] = fn
            found.append((path, fn, w, h))
    return found


def main():
    if not os.path.isdir(SRC):
        sys.exit(f"No art folder at {SRC}")

    meta = {}
    if os.path.exists(SIDECAR):
        with open(SIDECAR, encoding="utf-8") as fh:
            meta = {k: v for k, v in json.load(fh).items() if not k.startswith("_")}

    for sub in ("thumb", "full"):
        os.makedirs(os.path.join(OUT, sub), exist_ok=True)

    print(f"Scanning {SRC} ...")
    items = collect()
    if not items:
        sys.exit("No artwork found.")

    # Stable, readable derived names; the manifest is the only reference to them.
    for stale in os.listdir(os.path.join(OUT, "thumb")):
        os.remove(os.path.join(OUT, "thumb", stale))
    for stale in os.listdir(os.path.join(OUT, "full")):
        os.remove(os.path.join(OUT, "full", stale))

    manifest = []
    for i, (path, fn, w, h) in enumerate(items, 1):
        slug = f"artwork-{i:02d}"
        im = Image.open(path)
        im = ImageOps.exif_transpose(im).convert("RGB")

        thumb = im.copy()
        thumb.thumbnail((THUMB_W, THUMB_W * 3), Image.LANCZOS)
        thumb.save(os.path.join(OUT, "thumb", slug + ".jpg"),
                   "JPEG", quality=THUMB_Q, optimize=True, progressive=True)

        full = im.copy()
        full.thumbnail((FULL_MAX, FULL_MAX), Image.LANCZOS)
        full.save(os.path.join(OUT, "full", slug + ".jpg"),
                  "JPEG", quality=FULL_Q, optimize=True, progressive=True)

        entry = meta.get(fn, {})
        title = entry.get("title") or title_from(fn)
        alt = entry.get("alt") or (
            f"{title}, artwork by Karri Amrutha." if title
            else "Artwork by Karri Amrutha.")

        manifest.append({
            "id": slug,
            "thumb": f"assets/gallery/thumb/{slug}.jpg",
            "full": f"assets/gallery/full/{slug}.jpg",
            "source": os.path.relpath(path, ROOT).replace("\\", "/"),
            "w": thumb.width,
            "h": thumb.height,
            "fullW": full.width,
            "fullH": full.height,
            "title": title,
            "alt": alt,
        })
        print(f"  {slug}  {thumb.width}x{thumb.height}  {fn[:48]}"
              f"{'  title=' + title if title else ''}")

    data = os.path.join(OUT, "gallery-data.js")
    with open(data, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by tools/build-gallery.py — do not edit by hand. */\n")
        fh.write("window.ART_GALLERY = ")
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write(";\n")

    tkb = sum(os.path.getsize(os.path.join(OUT, "thumb", m["id"] + ".jpg")) for m in manifest) // 1024
    fkb = sum(os.path.getsize(os.path.join(OUT, "full", m["id"] + ".jpg")) for m in manifest) // 1024
    print(f"\n{len(manifest)} artworks -> {data}")
    print(f"thumbs {tkb} KB total (lazy-loaded), full {fkb} KB total (lightbox only)")


if __name__ == "__main__":
    main()
