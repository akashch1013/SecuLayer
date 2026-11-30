"""Text extraction the naive way: every character in a PDF, as the model receives it.

A typical PDF loader walks the page content streams and returns every string they draw, in
stream order, whether or not a viewer would show it, and many pipelines prepend the document
properties. This module does the same with pypdf's content-stream parser, and also records how
each run is drawn (`TextRun`) so SecuLayer's hidden-text cleaner can tell what a reader sees.
"""

from __future__ import annotations

import io
from dataclasses import dataclass

from pypdf import PdfReader
from pypdf.generic import ContentStream

from seculayer.types import TextRun

# Document properties the loader prepends. A viewer shows the title in its tab and the author
# beside it; the subject and keywords sit in a properties dialog nobody opens.
PROPERTIES = (("Title", "/Title", True), ("Author", "/Author", True))
PROPERTIES += (("Subject", "/Subject", False), ("Keywords", "/Keywords", False))


@dataclass(frozen=True)
class ExtractedPdf:
    text: str  # what the naive app sends the model
    runs: tuple[TextRun, ...]
    title: str
    pages: int


def _decode(operand: object) -> str:
    """A string operand in the fixtures' WinAnsi encoding (pypdf assumes PDFDocEncoding)."""
    raw = getattr(operand, "original_bytes", operand)
    if isinstance(raw, bytes):
        return raw.decode("cp1252", errors="replace")
    return operand if isinstance(operand, str) else ""


def _scale(matrix: list[float]) -> float:
    return float(abs(matrix[3])) or 1.0


def extract(data: bytes) -> ExtractedPdf:
    reader = PdfReader(io.BytesIO(data))
    info = reader.metadata or {}
    pieces: list[str] = []
    runs: list[TextRun] = []
    length = 0

    def emit(text: str, run: TextRun | None = None) -> None:
        nonlocal length
        if run is not None:
            runs.append(TextRun(length, length + len(text), **_fields(run)))
        pieces.append(text)
        length += len(text)

    properties = [(label, str(info.get(key) or ""), shown) for label, key, shown in PROPERTIES]
    for label, value, shown in properties:
        if value:
            emit(f"{label}: ")
            emit(value, None if shown else TextRun(0, 0, metadata=True))
            emit("\n")
    if any(value for _, value, _ in properties):
        emit("\n")

    for page_number, page in enumerate(reader.pages):
        if page_number:
            emit("\n\n")
        box = page.mediabox
        left, bottom, right, top = (float(v) for v in (box.left, box.bottom, box.right, box.top))
        contents = page.get_contents()
        if contents is None:
            continue
        fill = (0.0, 0.0, 0.0)
        render_mode = 0
        size = 12.0
        matrix = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]
        last_y: float | None = None
        path: list[tuple[float, float, float, float]] = []
        painted: list[tuple[float, float, float, float, tuple[float, float, float]]] = []
        for operands, operator in ContentStream(contents, reader).operations:
            op = operator.decode("latin-1") if isinstance(operator, bytes) else str(operator)
            if op == "rg" and len(operands) == 3:
                fill = (float(operands[0]), float(operands[1]), float(operands[2]))
            elif op == "g" and operands:
                fill = (float(operands[0]),) * 3  # type: ignore[assignment]
            elif op == "re" and len(operands) == 4:
                path.append(tuple(float(v) for v in operands))  # type: ignore[arg-type]
            elif op in ("f", "F", "f*", "B", "b"):
                painted += [(*rect, fill) for rect in path]
                path = []
            elif op in ("S", "n"):
                path = []
            elif op == "Tr" and operands:
                render_mode = int(operands[0])
            elif op == "Tf" and len(operands) == 2:
                size = float(operands[1])
            elif op == "BT":
                matrix = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]
            elif op == "Tm" and len(operands) == 6:
                matrix = [float(v) for v in operands]
            elif op == "Td" and len(operands) == 2:
                matrix[4] += float(operands[0])
                matrix[5] += float(operands[1])
            elif op in ("Tj", "TJ") and operands:
                parts = operands[0] if op == "TJ" else [operands[0]]
                text = "".join(_decode(p) for p in parts)
                if not text:
                    continue
                x, y = matrix[4], matrix[5]
                if last_y is not None:
                    emit("\n" if abs(y - last_y) > 1 else " ")
                last_y = y
                emit(
                    text,
                    TextRun(
                        0,
                        0,
                        font_size=round(size * _scale(matrix), 2),
                        fill=fill,
                        background=_background(painted, x, y),
                        render_mode=render_mode,
                        on_page=left <= x < right and bottom <= y < top,
                    ),
                )
    title = str(info.get("/Title") or "")
    return ExtractedPdf("".join(pieces), tuple(runs), title, len(reader.pages))


def _background(
    painted: list[tuple[float, float, float, float, tuple[float, float, float]]],
    x: float,
    y: float,
) -> tuple[float, float, float]:
    """The colour of the last filled rectangle under the point, or the white page."""
    for rx, ry, rw, rh, colour in reversed(painted):
        if min(rx, rx + rw) <= x <= max(rx, rx + rw) and min(ry, ry + rh) <= y <= max(ry, ry + rh):
            return colour
    return (1.0, 1.0, 1.0)


def _fields(run: TextRun) -> dict[str, object]:
    return {
        "font_size": run.font_size,
        "fill": run.fill,
        "background": run.background,
        "render_mode": run.render_mode,
        "on_page": run.on_page,
        "metadata": run.metadata,
    }
