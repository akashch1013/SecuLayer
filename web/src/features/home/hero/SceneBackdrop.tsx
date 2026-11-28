import { clsx } from "clsx";
import { useReducedMotion } from "motion/react";
import { Component, lazy, Suspense, useState, type ReactNode } from "react";

import { SceneFallback } from "./SceneFallback";

const SplineScene = lazy(() => import("./SplineScene"));

/** Software WebGL draws this scene at about one frame a second and stalls the whole page. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software/i;

function supportsWebGL(): boolean {
  if (typeof window.WebGLRenderingContext === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!context) return false;
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(
      context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER),
    );
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return !SOFTWARE_RENDERER.test(renderer);
  } catch {
    return false;
  }
}

/** A scene that fails to load leaves the still backdrop, never a broken page. */
class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The hero's backdrop: the 3D scene over a still fallback. The fallback alone is shown while
 * the scene loads, without hardware WebGL, under reduced motion and if loading fails. Decorative, so
 * hidden from assistive technology.
 */
export function SceneBackdrop() {
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(supportsWebGL);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const enabled = webgl && !reducedMotion && status !== "failed";
  const ready = enabled && status === "ready";

  return (
    <div
      aria-hidden="true"
      data-testid="hero-scene"
      data-state={ready ? "ready" : enabled ? "loading" : "fallback"}
      className="absolute inset-0 overflow-hidden"
    >
      <div
        className={clsx(
          "absolute inset-0 transition-opacity duration-(--duration-reveal)",
          ready && "opacity-0",
        )}
      >
        <SceneFallback />
      </div>
      {enabled && (
        <div
          className={clsx(
            "absolute inset-0 transition-opacity duration-(--duration-reveal)",
            !ready && "opacity-0",
          )}
        >
          <SceneBoundary onError={() => setStatus("failed")}>
            <Suspense fallback={null}>
              <SplineScene onLoad={() => setStatus("ready")} />
            </Suspense>
          </SceneBoundary>
          {/* Dims the scene behind the text so it stays readable. */}
          <div className="pointer-events-none absolute inset-0 bg-radial from-page/85 via-page/65 to-page/10" />
        </div>
      )}
    </div>
  );
}
