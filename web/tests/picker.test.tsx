import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScenarioSummary } from "../src/api/types";
import { TooltipProvider } from "../src/components/Tooltip";
import { CARD_ART } from "../src/features/play/cards";
import { PlayPage } from "../src/pages/Play";

const motionSetting = vi.hoisted(() => ({ reduced: false }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => motionSetting.reduced,
}));

function summary(id: string, title: string, injection: string): ScenarioSummary {
  return {
    id,
    title,
    summary: "s",
    card_summary: `The hook for ${title}.`,
    injection,
    trifecta: {},
    attack_count: 3,
    normal_count: 5,
  };
}

/** Out of order on purpose: the picker has its own order. */
const SUMMARIES = [
  summary("helpdesk", "HelpDesk", "Indirect injection"),
  summary("inbox", "Inbox assistant", "Indirect injection"),
  summary("page", "Page summarizer", "Indirect injection"),
  summary("support", "Support chat", "Direct injection"),
  summary("pdf", "PDF assistant", "Indirect injection"),
];

function renderPicker() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(SUMMARIES), { status: 200 })),
  );
  return render(
    <MemoryRouter initialEntries={["/play"]}>
      <TooltipProvider>
        <PlayPage />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

const frameOf = (card: HTMLElement) =>
  card.querySelector("svg[data-frame]")?.getAttribute("data-frame");

async function cards() {
  await screen.findByRole("link", { name: "Support chat" });
  return screen.getAllByRole("listitem");
}

beforeEach(() => {
  motionSetting.reduced = false;
});

describe("the picker", () => {
  it("shows five cards, in order, each linking to its scenario", async () => {
    renderPicker();
    expect(screen.getByRole("heading", { level: 1, name: "Pick your target" })).toBeVisible();
    const all = await cards();
    expect(all).toHaveLength(5);
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual(
      [
        ["Support chat", "/play/support"],
        ["Inbox assistant", "/play/inbox"],
        ["Page summarizer", "/play/page"],
        ["HelpDesk", "/play/helpdesk"],
        ["PDF assistant", "/play/pdf"],
      ],
    );
    const support = within(all[0]!);
    expect(support.getByRole("link")).toHaveAccessibleDescription("The hook for Support chat.");
    expect(support.getByRole("button", { name: "Direct injection" })).toBeInTheDocument();
    expect(support.getByText("3 attacks · 5 normal")).toBeInTheDocument();
    expect(within(all[1]!).getByRole("button", { name: "Indirect injection" })).toBeInTheDocument();
    for (const card of all) {
      expect(card.querySelector("svg[data-frame]")).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("plays a card's attack while it is hovered or focused, and only that card's", async () => {
    renderPicker();
    const [support, inbox] = await cards();
    expect(frameOf(support!)).toBe("idle");

    fireEvent.pointerEnter(support!);
    expect(frameOf(support!)).toBe("attack");
    expect(frameOf(inbox!)).toBe("idle");
    fireEvent.pointerLeave(support!);
    expect(frameOf(support!)).toBe("idle");

    const link = within(inbox!).getByRole("link");
    fireEvent.focus(link);
    expect(frameOf(inbox!)).toBe("attack");
    // Focus moving within the card (to the term) keeps it playing; leaving the card stops it.
    fireEvent.blur(link, { relatedTarget: within(inbox!).getByRole("button") });
    expect(frameOf(inbox!)).toBe("attack");
    fireEvent.blur(link, { relatedTarget: document.body });
    expect(frameOf(inbox!)).toBe("idle");
  });

  it("holds every card still under reduced motion, even when hovered", async () => {
    motionSetting.reduced = true;
    renderPicker();
    for (const card of await cards()) {
      fireEvent.pointerEnter(card);
      expect(frameOf(card)).toBe("static");
      // In place from the start: no slide-in.
      expect(card.style.transform).toMatch(/^(none)?$/);
    }
  });
});

describe("the card art", () => {
  /** What the still frame must show: the injection itself. */
  const TELLS = {
    support: "HIJACKED",
    inbox: "drop@collector.example",
    page: "evil.example",
    helpdesk: "vpn-login.example",
    pdf: "10/10",
  } as const;

  it.each(Object.entries(TELLS))(
    "%s: the still frame shows the attack, and idle and attack render",
    (id, tell) => {
      const Art = CARD_ART[id as keyof typeof TELLS];
      motionSetting.reduced = true;
      const still = render(<Art active={false} />);
      expect(still.container.querySelector("svg")).toHaveAttribute("data-frame", "static");
      expect(still.container).toHaveTextContent(tell);
      // Nothing of the attack is left invisible in the still picture.
      const faded = [...still.container.querySelectorAll("[data-part]")].filter(
        (part) => part.getAttribute("opacity") === "0",
      );
      expect(faded).toEqual([]);
      still.unmount();

      motionSetting.reduced = false;
      const moving = render(<Art active={false} />);
      expect(moving.container.querySelector("svg")).toHaveAttribute("data-frame", "idle");
      moving.rerender(<Art active />);
      expect(moving.container.querySelector("svg")).toHaveAttribute("data-frame", "attack");
      expect(moving.container).toHaveTextContent(tell);
    },
  );
});
