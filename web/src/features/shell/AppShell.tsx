import { RotateCw, Unplug } from "lucide-react";
import { useEffect, useRef } from "react";
import { matchPath, Outlet, useLocation, useNavigationType } from "react-router";

import { Button } from "../../components/Button";
import { Code } from "../../components/Code";
import { ErrorState } from "../../components/EmptyState";
import { Container } from "../../components/Page";
import { TooltipProvider } from "../../components/Tooltip";
import { BackHeader } from "./BackHeader";
import { Footer } from "./Footer";
import { MetaProvider, useMeta } from "./meta";
import { TopBar } from "./TopBar";

function ServerUnreachable() {
  const meta = useMeta();
  return (
    <Container className="py-12">
      <ErrorState
        icon={Unplug}
        title="Can't reach the SecuLayer server."
        help={
          <>
            Is <Code>./run.sh</Code> still running?
          </>
        }
        action={
          <Button variant="secondary" icon={RotateCw} onClick={meta.retry}>
            Try again
          </Button>
        }
      />
    </Container>
  );
}

function Main() {
  const meta = useMeta();
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);

  // A new page starts at the top, unless the link names a section (/how#patterns).
  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    // Move keyboard and screen-reader users into the new page after navigation.
    // Keep initial-load and same-page controls' focus intact, and treat a redirect (a replace,
    // such as /lab → /play) as part of the navigation that caused it.
    if (previousPath.current !== pathname && navigationType !== "REPLACE") {
      document.getElementById("main")?.focus({ preventScroll: true });
    }
    previousPath.current = pathname;
  }, [pathname, hash, navigationType]);

  return (
    <main id="main" tabIndex={-1} className="flex-1">
      {meta.status === "error" ? <ServerUnreachable /> : <Outlet />}
    </main>
  );
}

/** Which chrome a screen gets: the home top bar, the back-to-home header, or none. */
export function chromeFor(pathname: string): "home" | "page" | "scenario" {
  if (pathname === "/") return "home";
  if (matchPath("/play/:scenarioId", pathname)) return "scenario";
  return "page";
}

/**
 * The frame on every screen. Home has the top bar and footer; the other pages a tiny
 * back-to-home header and the footer; a scenario view is full screen with neither.
 */
export function AppShell() {
  const chrome = chromeFor(useLocation().pathname);
  return (
    <MetaProvider>
      <TooltipProvider delayDuration={300}>
        <div className="flex min-h-screen flex-col bg-page">
          <a
            href="#main"
            className="sr-only rounded-control bg-page px-4 py-2 text-small font-semibold text-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border focus:border-border-control"
          >
            Skip to main content
          </a>
          {chrome === "home" ? <TopBar /> : chrome === "page" ? <BackHeader /> : null}
          <Main />
          {chrome !== "scenario" && <Footer />}
        </div>
      </TooltipProvider>
    </MetaProvider>
  );
}
