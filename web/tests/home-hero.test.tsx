import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "../src/components/Tooltip";
import { Hero } from "../src/features/home/Hero";
import { hideTemplateOverlay } from "../src/features/home/hero/templateOverlay";

const state = vi.hoisted(() => ({ reducedMotion: false, scene: "loads" as "loads" | "throws" }));

vi.mock("motion/react", () => ({ useReducedMotion: () => state.reducedMotion }));

// The real scene needs WebGL, which jsdom lacks. This stands in for it at the lazy boundary.
vi.mock("../src/features/home/hero/SplineScene", () => ({
  default: function FakeScene({ onLoad }: { onLoad: () => void }) {
    if (state.scene === "throws") throw new Error("scene failed to load");
    return (
      <button type="button" onClick={onLoad}>
        finish loading
      </button>
    );
  },
}));

const LINES = [
  "AI agents now read your email, browse the web and answer your customers.",
  "Everything they read can talk back.",
  "One hidden sentence can hijack them: that's prompt injection.",
  "SecuLayer is a five-layer shield for agentic AI, AI agents and support chatbots.",
  "Don't take our word for it: break one yourself.",
];

function renderHero() {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <Hero />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

const lines = () => [...screen.getByTestId("hero-lines").children].map((p) => p.textContent);
const typing = () => screen.getByTestId("hero-lines").dataset.typing;
const sceneState = () => screen.getByTestId("hero-scene").dataset.state;

function giveWebGL(renderer = "ANGLE (Intel, Iris Xe Graphics)") {
  vi.stubGlobal("WebGLRenderingContext", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    getExtension: () => null,
    getParameter: () => renderer,
  } as unknown as RenderingContext);
}

describe("landing hero", () => {
  beforeEach(() => {
    state.reducedMotion = false;
    state.scene = "loads";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 404 })),
    );
  });

  it("has the headline, five lines and one button into the scenario picker", () => {
    renderHero();
    expect(
      screen.getByRole("heading", { level: 1, name: "Prompt injection, shown and stopped" }),
    ).toBeInTheDocument();
    // The whole text is there from the start, even while it is still being typed.
    expect(typing()).toBe("true");
    expect(lines()).toEqual(LINES);
    expect(screen.getByRole("button", { name: "prompt injection" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hijack an agent" })).toHaveAttribute("href", "/play");
  });

  it("types the lines out over a few seconds", () => {
    vi.useFakeTimers();
    try {
      renderHero();
      act(() => void vi.advanceTimersByTime(1000));
      expect(typing()).toBe("true");
      act(() => void vi.advanceTimersByTime(4000));
      expect(typing()).toBe("false");
      expect(lines()).toEqual(LINES);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows everything at once on a key press", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.keyboard("{Tab}");
    expect(typing()).toBe("false");
    expect(lines()).toEqual(LINES);
  });

  it("does not type under reduced motion", () => {
    state.reducedMotion = true;
    renderHero();
    expect(typing()).toBe("false");
  });

  it("shows the still backdrop without WebGL", () => {
    renderHero();
    expect(sceneState()).toBe("fallback");
    expect(screen.queryByText("finish loading")).not.toBeInTheDocument();
  });

  it("keeps the still backdrop when WebGL is only software", () => {
    giveWebGL("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)");
    renderHero();
    expect(sceneState()).toBe("fallback");
  });

  it("loads the 3D scene when WebGL works", async () => {
    giveWebGL();
    const user = userEvent.setup();
    renderHero();
    expect(sceneState()).toBe("loading");
    await user.click(await screen.findByText("finish loading"));
    expect(sceneState()).toBe("ready");
  });

  it("never loads the 3D scene under reduced motion", () => {
    giveWebGL();
    state.reducedMotion = true;
    renderHero();
    expect(sceneState()).toBe("fallback");
    expect(screen.queryByText("finish loading")).not.toBeInTheDocument();
  });

  it("keeps the page usable when the scene fails", async () => {
    giveWebGL();
    state.scene = "throws";
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderHero();
    await vi.waitFor(() => expect(sceneState()).toBe("fallback"));
    expect(screen.getByRole("link", { name: "Hijack an agent" })).toBeInTheDocument();
  });

  it("hides the scene template's own text and button, but not the chain mail", () => {
    const names = [
      "Logo",
      "Title",
      "Button",
      "Group 2",
      "An absolute nonsense I wrote just to fill up the space here",
      "Chain",
      "Donut Instance",
      "Camera",
    ];
    const objects = names.map((name) => ({ name, visible: true }));
    hideTemplateOverlay({ getAllObjects: () => objects } as unknown as Parameters<
      typeof hideTemplateOverlay
    >[0]);
    expect(objects.filter((o) => o.visible).map((o) => o.name)).toEqual([
      "Chain",
      "Donut Instance",
      "Camera",
    ]);
  });
});
