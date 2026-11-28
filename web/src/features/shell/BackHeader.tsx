import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import { Container } from "../../components/Page";
import { TextSizeToggle } from "./TextSizeToggle";

/** A tiny header for the info pages: the way back home, and the large-text switch. */
export function BackHeader() {
  return (
    <header className="border-b border-border bg-page">
      <Container className="flex h-12 items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-display text-small font-semibold text-ink-2 transition-colors duration-(--duration-hover) ease-standard hover:text-accent"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>
            <span aria-hidden="true" className="text-accent">
              &gt;_{" "}
            </span>
            SecuLayer home
          </span>
        </Link>
        <TextSizeToggle />
      </Container>
    </header>
  );
}
