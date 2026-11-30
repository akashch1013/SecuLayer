import { useCallback, useEffect, useState } from "react";

import { loadPdf, type PdfDocument } from "./pdfjs";

export type PdfState =
  | { status: "loading" }
  | { status: "ready"; document: PdfDocument }
  | { status: "error"; message: string };

/** The PDF at `url`, opened with pdf.js, and a way to try again after an error. */
export function usePdf(url: string): { state: PdfState; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: PdfState } | null>(null);
  const key = `${url}#${attempt}`;

  useEffect(() => {
    let current = true;
    let opened: PdfDocument | null = null;
    loadPdf(url).then(
      (document) => {
        opened = document;
        if (current) setResult({ key, state: { status: "ready", document } });
        else void document.destroy();
      },
      (error: unknown) => {
        if (!current) return;
        const message = error instanceof Error ? error.message : String(error);
        setResult({ key, state: { status: "error", message } });
      },
    );
    return () => {
      current = false;
      if (opened) void opened.destroy();
    };
  }, [url, key]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // A result for another file (or an earlier attempt) means this one is still loading.
  const state: PdfState = result?.key === key ? result.state : { status: "loading" };
  return { state, retry };
}
