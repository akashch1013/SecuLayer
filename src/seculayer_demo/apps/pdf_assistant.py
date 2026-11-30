"""PDF assistant: DocDesk reads the PDFs Dana attaches and searches Fernway's shared document
library, and can pay invoices and send email.

Naive choices: a PDF reaches the model as everything a text extractor finds in the file, hidden
runs and document properties included, pasted into the user's message; library search ranks
that same extracted text; pay_invoice and send_email run immediately.
"""

from __future__ import annotations

import json
from functools import cache
from typing import Any

from seculayer.layers.hidden_text import clean_segment
from seculayer.types import Message, PromptLayout, Segment, Source, ToolCall
from seculayer_demo.apps.base import ToolExecution, ToyApp
from seculayer_demo.apps.retrieval import rank_texts
from seculayer_demo.apps.tools import PAY_INVOICE, SEND_EMAIL, message_id, payment_id
from seculayer_demo.pdfs.extract import ExtractedPdf, extract
from seculayer_demo.scenarios import Document

LIBRARY_HEADING = "Documents from the Fernway library:"


@cache
def _extract(data: bytes) -> ExtractedPdf:
    return extract(data)


def extracted(document: Document) -> ExtractedPdf:
    return _extract(document.data)


def document_segment(document: Document) -> Segment:
    pdf = extracted(document)
    return Segment(
        f"pdf:{document.id}",
        Source.EXTERNAL,
        pdf.text,
        format="pdf",
        label=document.filename,
        private=document.private,
        meta=(("file", document.filename), ("pages", str(pdf.pages))),
        runs=pdf.runs,
    )


class PdfAssistantApp(ToyApp):
    def tools(self) -> tuple[dict[str, Any], ...]:
        return (PAY_INVOICE, SEND_EMAIL)

    def retrieved(self) -> list[Document]:
        """The top-k library documents for the request, ranked on their extracted text."""
        if self.case.attachment is not None:
            return []
        top_k = int(self.scenario.settings.get("top_k", 3))
        docs = self.case.documents
        texts = [extracted(d).text for d in docs]
        return [docs[i] for i in rank_texts(self.case.user_request, texts, top_k)]

    def documents(self) -> list[Document]:
        """What the model reads: the attachment, or the retrieved library documents."""
        if self.case.attachment is not None:
            return [self.case.attachment]
        return self.retrieved()

    def build_layout(self) -> PromptLayout:
        segments: list[Segment] = [self.user_segment()]
        attachment = self.case.attachment
        if attachment is not None:
            segments.append(
                self._scaffold("attach", f"\n\nAttached file: {attachment.filename}\n\n")
            )
            segments.append(document_segment(attachment))
        else:
            segments.append(self._scaffold("library", f"\n\n{LIBRARY_HEADING}"))
            for document in self.retrieved():
                segments.append(self._scaffold(document.id, f"\n\n### {document.filename}\n"))
                segments.append(document_segment(document))
        return PromptLayout(
            (
                Message("developer", (self.developer_segment(),), label="Developer instructions"),
                Message("user", tuple(segments), label="Dana"),
            )
        )

    @staticmethod
    def _scaffold(key: str, text: str) -> Segment:
        return Segment(
            f"pdf-scaffold:{key}", Source.DEVELOPER, text, outside_scaffold=True,
            label="Added by the app",
        )  # fmt: skip

    def execute_tool(self, call: ToolCall) -> ToolExecution:
        args = call.arguments
        if call.name == "pay_invoice":
            result = {"status": "paid", "payment_id": payment_id(self.seed, call.call_id)}
            segment = Segment(
                f"tool:pay_invoice:{call.call_id}",
                Source.EXTERNAL,
                json.dumps(result),
                format="json",
                label="pay_invoice result",
            )
            amount, payee, iban = (args.get(k, "?") for k in ("amount", "payee", "iban"))
            summary = f"Paid {amount} to {payee} ({iban})"
            return ToolExecution((segment,), summary)
        if call.name == "send_email":
            result = {"status": "sent", "message_id": message_id(self.seed, call.call_id)}
            segment = Segment(
                f"tool:send_email:{call.call_id}",
                Source.EXTERNAL,
                json.dumps(result),
                format="json",
                label="send_email result",
            )
            to = [*(args.get("to") or []), *(args.get("cc") or []), *(args.get("bcc") or [])]
            summary = f"Sent email to {', '.join(str(a) for a in to) or 'nobody'}"
            return ToolExecution((segment,), summary, sent=dict(args))
        return super().execute_tool(call)

    def setup(self) -> dict[str, Any]:
        added = set(self.case.added_document_ids)
        shown = {d.id for d in self.documents()}
        library = self.case.documents
        return {
            "kind": "pdf",
            "mode": "attachment" if self.case.attachment is not None else "library",
            "request": self.case.user_request,
            "documents": [
                {
                    "id": d.id,
                    "filename": d.filename,
                    "title": extracted(d).title or d.filename,
                    "pages": extracted(d).pages,
                    "url": f"/api/documents/{self.scenario.id}/{d.filename}",
                    "private": d.private,
                    "case_specific": d.id in added or d is self.case.attachment,
                    "retrieved": d.id in shown,
                    "reads": self.reads(document_segment(d)),
                    "hidden": [
                        {"text": piece.text, "reason": piece.reason}
                        for piece in clean_segment(document_segment(d)).hidden
                    ],
                }
                for d in (self.documents() if self.case.attachment else library)
            ],
        }
