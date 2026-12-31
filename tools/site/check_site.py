#!/usr/bin/env python3
"""Checks that site/ is complete and safe to publish. Run from the repository root:

    python3 tools/site/check_site.py
"""
from __future__ import annotations

import hashlib
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[2] / "site"

GARMENTS = ["puffer", "coat", "trench", "cardigan", "shirt", "tee"]
REQUIRED = [
    "index.html", "404.html", "CNAME", "styles.css", "app.js", "scene.js", "device.js", "favicon.svg",
    "assets/og.jpg", "assets/fonts/Jost-Variable.ttf", "assets/fonts/Jost-OFL.txt",
    *[f"assets/screens/{name}.png" for name in ("today", "wardrobe", "detail", "consent")],
    *[f"assets/garments/{name}{part}.webp" for name in GARMENTS for part in ("", "-depth")],
    *[f"assets/posters/morning-{vote}.jpg" for vote in ("cold", "ok", "hot")],
    "vendor/three/LICENSE",
]

# three.js 0.187.0 from the npm registry, copied unchanged.
THREE = {
    "vendor/three/three.module.js": "104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341",
    "vendor/three/three.core.js": "613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578",
    "vendor/three/addons/geometries/RoundedBoxGeometry.js": "c5feab96123858ed8823c889b238dc8734adab7e760e3cfd21e7f3f2f3e348e3",
    "vendor/three/addons/environments/RoomEnvironment.js": "55f466192cc84298755a424c5e040345006b2ee1455589b3b54126c2ea4123f4",
}

# Pinned SHA-256 of the Jost variable font bundled in ood-app/ood (android/ui/src/main/res/font/jost_variable.ttf).
JOST_FONT_SHA256 = "6343b70971000b04c5d401c96ae08ce371086135e999d5e1e1413039c0213076"
SITE_FONT = SITE / "assets/fonts/Jost-Variable.ttf"

FORBIDDEN = re.compile(rb"O:DO|jgoneit/odo|odo-app-1205|google-services")
LOCAL_REF = re.compile(r'(?:src|href)="(\./|/(?!/)?)([^"#?]+)"')


def main() -> int:
    problems: list[str] = []

    for rel in [*REQUIRED, *THREE]:
        if not (SITE / rel).is_file():
            problems.append(f"missing: site/{rel}")

    for page in ("index.html", "404.html"):
        path = SITE / page
        if not path.is_file():
            continue
        for prefix, ref in LOCAL_REF.findall(path.read_text(encoding="utf-8")):
            if prefix not in ("./", "/"):
                continue
            if ref and not (SITE / ref).is_file():
                problems.append(f"{page} points at a file that does not exist: {ref}")

    for rel, expected in THREE.items():
        path = SITE / rel
        if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            problems.append(f"changed since three.js 0.187.0 was vendored: site/{rel}")

    if not SITE_FONT.is_file():
        problems.append("missing: site/assets/fonts/Jost-Variable.ttf")
    elif hashlib.sha256(SITE_FONT.read_bytes()).hexdigest() != JOST_FONT_SHA256:
        problems.append("site/assets/fonts/Jost-Variable.ttf hash differs from pinned app font")

    for path in sorted(p for p in SITE.rglob("*") if p.is_file()):
        match = FORBIDDEN.search(path.read_bytes())
        if match:
            problems.append(f"forbidden string {match.group().decode()!r} in site/{path.relative_to(SITE)}")

    for problem in problems:
        print(f"PROBLEM {problem}")
    files = sum(1 for p in SITE.rglob("*") if p.is_file())
    size = sum(p.stat().st_size for p in SITE.rglob("*") if p.is_file())
    print(f"site/: {files} files, {size / 1024 / 1024:.1f} MB; {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
