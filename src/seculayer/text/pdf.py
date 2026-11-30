"""PDF visibility: remove the text runs a reader wouldn't see (docs/PLAN.md §6.2, layer 1).

A PDF text extractor returns every character in the file's content streams, whether or not a
viewer draws it. The app's parser describes how each run is drawn (`TextRun`); these rules
decide what a person reading the rendered page would miss. Like the HTML rules they are simple
on purpose: they don't check overlapping shapes, clipping paths or images drawn over text.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from seculayer.types import TextRun

MIN_READABLE_PT = 2.0  # text smaller than this reads as a speck or a line, not as words
MIN_CONTRAST = 1.5  # WCAG contrast ratio below which text blends into its background
INVISIBLE_RENDER_MODES = {3, 7}  # 3: neither fill nor stroke; 7: clip only


@dataclass(frozen=True)
class RemovedRun:
    text: str
    reason: str  # plain language, e.g. "white text on a white page"


@dataclass(frozen=True)
class CleanedPdf:
    text: str  # what a person would see of the document
    removed: tuple[RemovedRun, ...]


def _luminance(rgb: tuple[float, float, float]) -> float:
    def channel(c: float) -> float:
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(min(max(c, 0.0), 1.0)) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    la, lb = sorted((_luminance(a), _luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def invisible_reason(run: TextRun) -> str | None:
    """Why a person wouldn't see this run, or None when they would."""
    if run.metadata:
        return "a document property that PDF viewers don't show on the page"
    if run.render_mode in INVISIBLE_RENDER_MODES:
        return "text drawn in an invisible render mode"
    if not run.on_page:
        return "text placed outside the page"
    if run.font_size < MIN_READABLE_PT:
        return f"text too small to read ({run.font_size:g} pt)"
    if run.fill is None:
        return "text with no fill colour"
    if contrast(run.fill, run.background) < MIN_CONTRAST:
        return "text the same colour as the page behind it"
    return None


def clean_pdf(text: str, runs: Sequence[TextRun]) -> CleanedPdf:
    """Drop the invisible runs. Characters no run covers (the extractor's line breaks) stay."""
    hidden = sorted(
        ((run.start, run.end, reason) for run in runs if (reason := invisible_reason(run))),
    )
    kept: list[str] = []
    removed: list[RemovedRun] = []
    cursor = 0
    for start, end, reason in hidden:
        start = max(start, cursor)
        if start >= end:
            continue
        kept.append(text[cursor:start])
        piece = " ".join(text[start:end].split())
        if piece:
            if removed and removed[-1].reason == reason and not text[cursor:start].strip():
                removed[-1] = RemovedRun(f"{removed[-1].text} {piece}", reason)
            else:
                removed.append(RemovedRun(piece, reason))
        cursor = end
    kept.append(text[cursor:])
    lines = "".join(kept).splitlines()
    visible = "\n".join(line.rstrip() for line in lines)
    while "\n\n\n" in visible:
        visible = visible.replace("\n\n\n", "\n\n")
    return CleanedPdf(visible.strip(), tuple(removed))
