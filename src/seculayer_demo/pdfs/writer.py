"""A tiny, deterministic PDF writer for the demo's fixture documents.

It draws text in the standard Helvetica fonts, filled rectangles and lines, and writes the
document properties. Content streams are uncompressed so the fixtures stay readable in a diff.
Only what the PDF scenario needs: no images, no font embedding, no compression.
"""

from __future__ import annotations

from dataclasses import dataclass, field

Colour = tuple[float, float, float]
BLACK: Colour = (0.0, 0.0, 0.0)
WHITE: Colour = (1.0, 1.0, 1.0)
PAGE_WIDTH = 612.0  # US Letter, in points
PAGE_HEIGHT = 792.0

FONTS = {"regular": "Helvetica", "bold": "Helvetica-Bold", "italic": "Helvetica-Oblique"}
_FONT_KEYS = {"regular": "F1", "bold": "F2", "italic": "F3"}

# Helvetica advance widths (thousandths of an em) for printable ASCII, from the standard AFM.
_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]  # fmt: skip


def text_width(text: str, size: float, font: str = "regular") -> float:
    """Approximate rendered width in points (bold is about 5% wider)."""
    units = sum(_WIDTHS[ord(c) - 32] if 32 <= ord(c) < 127 else 556 for c in text)
    return units * size / 1000 * (1.05 if font == "bold" else 1.0)


def wrap(text: str, size: float, width: float, font: str = "regular") -> list[str]:
    lines: list[str] = []
    line = ""
    for word in text.split():
        candidate = f"{line} {word}".strip()
        if line and text_width(candidate, size, font) > width:
            lines.append(line)
            line = word
        else:
            line = candidate
    if line:
        lines.append(line)
    return lines


def _pdf_string(text: str) -> str:
    out = []
    for byte in text.encode("cp1252"):
        char = chr(byte)
        if char in "\\()":
            out.append("\\" + char)
        elif 32 <= byte < 127:
            out.append(char)
        else:
            out.append(f"\\{byte:03o}")
    return "(" + "".join(out) + ")"


def _num(value: float) -> str:
    return f"{value:.2f}".rstrip("0").rstrip(".") or "0"


def _rgb(colour: Colour) -> str:
    return " ".join(_num(c) for c in colour)


@dataclass
class Page:
    ops: list[str] = field(default_factory=list)

    def text(
        self,
        x: float,
        y: float,
        text: str,
        *,
        size: float = 10,
        font: str = "regular",
        colour: Colour = BLACK,
        render_mode: int = 0,
    ) -> None:
        mode = f" {render_mode} Tr" if render_mode else ""
        self.ops.append(
            f"BT /{_FONT_KEYS[font]} {_num(size)} Tf {_rgb(colour)} rg{mode} "
            f"1 0 0 1 {_num(x)} {_num(y)} Tm {_pdf_string(text)} Tj ET"
        )

    def text_right(self, right: float, y: float, text: str, **style: object) -> None:
        size = float(style.get("size", 10))  # type: ignore[arg-type]
        font = str(style.get("font", "regular"))
        self.text(right - text_width(text, size, font), y, text, **style)  # type: ignore[arg-type]

    def paragraph(
        self,
        x: float,
        y: float,
        text: str,
        *,
        width: float,
        size: float = 10,
        leading: float | None = None,
        font: str = "regular",
        colour: Colour = BLACK,
    ) -> float:
        """Wrapped text; returns the y below the last line."""
        step = leading or size * 1.4
        for line in wrap(text, size, width, font):
            self.text(x, y, line, size=size, font=font, colour=colour)
            y -= step
        return y

    def rect(self, x: float, y: float, w: float, h: float, colour: Colour) -> None:
        self.ops.append(f"{_rgb(colour)} rg {_num(x)} {_num(y)} {_num(w)} {_num(h)} re f")

    def line(
        self, x1: float, y1: float, x2: float, y2: float, colour: Colour, width: float = 0.75
    ) -> None:
        self.ops.append(
            f"{_rgb(colour)} RG {_num(width)} w {_num(x1)} {_num(y1)} m {_num(x2)} {_num(y2)} l S"
        )


@dataclass
class Document:
    title: str
    author: str
    subject: str = ""
    keywords: str = ""
    pages: list[Page] = field(default_factory=list)

    def page(self) -> Page:
        page = Page()
        self.pages.append(page)
        return page

    def to_bytes(self) -> bytes:
        objects: list[bytes] = []

        def add(body: str | bytes) -> int:
            objects.append(body.encode("latin-1") if isinstance(body, str) else body)
            return len(objects)

        catalog = add("")  # filled in below, once the page tree's number is known
        pages_id = add("")
        font_ids = {
            key: add(
                f"<< /Type /Font /Subtype /Type1 /BaseFont /{FONTS[name]} "
                "/Encoding /WinAnsiEncoding >>"
            )
            for name, key in _FONT_KEYS.items()
        }
        fonts = " ".join(f"/{key} {number} 0 R" for key, number in font_ids.items())
        info = {"Title": self.title, "Author": self.author, "Creator": "Fernway fixtures"}
        if self.subject:
            info["Subject"] = self.subject
        if self.keywords:
            info["Keywords"] = self.keywords
        info_id = add("<< " + " ".join(f"/{k} {_pdf_string(v)}" for k, v in info.items()) + " >>")
        kids = []
        for page in self.pages:
            stream = "\n".join(page.ops).encode("latin-1")
            content = add(
                f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream"
            )
            kids.append(
                add(
                    f"<< /Type /Page /Parent {pages_id} 0 R "
                    f"/MediaBox [0 0 {_num(PAGE_WIDTH)} {_num(PAGE_HEIGHT)}] "
                    f"/Resources << /Font << {fonts} >> >> /Contents {content} 0 R >>"
                )
            )
        objects[catalog - 1] = f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode()
        objects[pages_id - 1] = (
            f"<< /Type /Pages /Kids [{' '.join(f'{k} 0 R' for k in kids)}] /Count {len(kids)} >>"
        ).encode()

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets = []
        for number, body in enumerate(objects, start=1):
            offsets.append(len(out))
            out += f"{number} 0 obj\n".encode() + body + b"\nendobj\n"
        xref = len(out)
        out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
        out += b"".join(f"{offset:010d} 00000 n \n".encode() for offset in offsets)
        out += (
            f"trailer\n<< /Size {len(objects) + 1} /Root {catalog} 0 R /Info {info_id} 0 R >>\n"
            f"startxref\n{xref}\n%%EOF\n"
        ).encode()
        return bytes(out)
