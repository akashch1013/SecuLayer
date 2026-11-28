import { clsx } from "clsx";
import { Link, NavLink } from "react-router";

import { Container } from "../../components/Page";
import { ModeIndicator } from "./ModeIndicator";
import { TextSizeToggle } from "./TextSizeToggle";

const NAV = [
  { to: "/how", label: "How it works" },
  { to: "/results", label: "Results" },
] as const;

/** The SecuLayer wordmark, with a terminal prompt. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={clsx(
        "inline-flex items-center gap-2 font-display text-h3 font-bold text-ink",
        className,
      )}
    >
      <span aria-hidden="true" className="text-accent">
        &gt;_
      </span>
      SecuLayer
    </Link>
  );
}

/** The home page's top bar. Other screens have a back-to-home header or none at all. */
export function TopBar() {
  return (
    <header className="border-b border-border bg-page">
      <Container className="flex h-16 items-center gap-10">
        <Logo />
        <nav aria-label="Main" className="flex h-full items-stretch gap-6">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                clsx(
                  "relative inline-flex items-center font-display text-small font-semibold whitespace-nowrap",
                  "transition-colors duration-(--duration-hover) ease-standard",
                  "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5",
                  isActive
                    ? "text-accent after:bg-accent"
                    : "text-ink-2 after:bg-transparent hover:text-accent",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <TextSizeToggle />
          <ModeIndicator />
        </div>
      </Container>
    </header>
  );
}
