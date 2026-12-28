#!/usr/bin/env python3
"""Prints size-adjust values for the Plex fallback faces in marketing's _font-files.scss.

Needs `pip install fonttools brotli` and macOS system fonts; run from the repo root.
"""

from fontTools.ttLib import TTFont

# Typical marketing copy, so the average width reflects real letter frequency.
SAMPLE = (
    "GlitchTip makes monitoring software easy. Track errors, monitor "
    "performance, and check site uptime all in one place. It's also open "
    "source, so you can view, modify, and use the code as you see fit. Run it "
    "on your server, or let us host it for you. Simple, open source error "
    "tracking. Pricing Blog Documentation Support Login Register Get started "
    "Installation Guide 0123456789"
)

PLEX = "src/assets/fonts"
SYSTEM = "/System/Library/Fonts/Supplemental"
PAIRS = [
    ("plex-sans/woff2/IBMPlexSans-Regular-Latin1.woff2", "Arial.ttf"),
    ("plex-sans/woff2/IBMPlexSans-Medium-Latin1.woff2", "Arial.ttf"),
    ("plex-sans/woff2/IBMPlexSans-SemiBold-Latin1.woff2", "Arial Bold.ttf"),
    ("plex-sans/woff2/IBMPlexSans-BoldItalic-Latin1.woff2", "Arial Bold Italic.ttf"),
    ("plex-mono/woff2/IBMPlexMono-Regular-Latin1.woff2", "Courier New.ttf"),
]


def average_width(path: str) -> float:
    """Mean advance width of SAMPLE's characters, in ems."""
    font = TTFont(path)
    units = font["head"].unitsPerEm
    cmap = font.getBestCmap()
    metrics = font["hmtx"].metrics
    widths = [metrics[cmap[ord(c)]][0] for c in SAMPLE if ord(c) in cmap]
    return sum(widths) / len(widths) / units


for plex, local in PAIRS:
    size = average_width(f"{PLEX}/{plex}") / average_width(f"{SYSTEM}/{local}")
    print(f"{plex.split('/')[-1]:38} {local:22} size-adjust {size * 100:.2f}%")
