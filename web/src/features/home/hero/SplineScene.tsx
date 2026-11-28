import Spline from "@splinetool/react-spline";
import { useEffect, useRef } from "react";

import { hideTemplateOverlay } from "./templateOverlay";

/**
 * The 3D scene. Loaded lazily (SceneBackdrop), so the Spline runtime stays out of the main
 * bundle. The scene file is served from this computer and needs no WASM. wasmPath keeps the
 * runtime off its CDN anyway; a replacement scene that needs WASM (physics, booleans) would
 * have to ship those files in public/scene and allow 'wasm-unsafe-eval' in the CSP.
 */
export default function SplineScene({ onLoad }: { onLoad: () => void }) {
  const wrapper = useRef<HTMLDivElement>(null);

  // The scene would swallow the wheel and touch drags to zoom; the page has to scroll instead.
  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    const keepFromScene = (event: Event) => event.stopPropagation();
    const events = ["wheel", "touchmove"] as const;
    for (const type of events) {
      element.addEventListener(type, keepFromScene, { capture: true, passive: true });
    }
    return () => {
      for (const type of events) {
        element.removeEventListener(type, keepFromScene, { capture: true });
      }
    };
  }, []);

  return (
    <div ref={wrapper} className="h-full w-full">
      <Spline
        scene="/scene/scene.splinecode"
        wasmPath="/scene"
        htmlContentMode="none"
        onLoad={(app) => {
          hideTemplateOverlay(app);
          onLoad();
        }}
      />
    </div>
  );
}
