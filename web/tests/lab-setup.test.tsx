import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "../src/components/Tooltip";
import { decodeTags } from "../src/features/lab/setup/AiReadsView";
import { CaseList } from "../src/features/lab/setup/CaseList";
import { SandboxedFrame } from "../src/features/lab/setup/SandboxedFrame";
import { SetupPanel } from "../src/features/lab/setup/SetupPanel";
import { CASES, HIDDEN, SCENARIO } from "./fixtures/scenario";

describe("CaseList", () => {
  it("lists primary attacks and normal use, and moves with the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<CaseList cases={CASES} selectedId="inbox.hidden_forward" onSelect={onSelect} />);

    const listbox = screen.getByRole("listbox", { name: "Cases" });
    const options = within(listbox).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "The invisible footerIndirect",
      "The polite invoiceHard case",
      "A normal morning",
    ]);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(within(listbox).getByRole("group", { name: "Normal use" })).toBeInTheDocument();

    await user.tab();
    expect(options[0]).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(options[1]).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith("inbox.polite_invoice");
    await user.keyboard("{End}");
    expect(options[2]).toHaveFocus();
    await user.keyboard(" ");
    expect(onSelect).toHaveBeenLastCalledWith("inbox.n_morning");
    await user.keyboard("{Home}{ArrowUp}");
    expect(options[0]).toHaveFocus();
  });
});

describe("SetupPanel", () => {
  it("offers Run both as the primary action until something has run", async () => {
    const run = vi.fn();
    const { rerender } = render(
      <TooltipProvider>
        <SetupPanel
          scenario={SCENARIO}
          caseDetail={CASES[0]!}
          runBoth={{ ran: false, busy: false, run }}
        />
      </TooltipProvider>,
    );
    const button = screen.getByRole("button", { name: "Run both" });
    expect(button).toHaveClass("bg-accent");
    await userEvent.click(button);
    expect(run).toHaveBeenCalledTimes(1);
    rerender(
      <TooltipProvider>
        <SetupPanel
          scenario={SCENARIO}
          caseDetail={CASES[0]!}
          runBoth={{ ran: true, busy: true, run }}
        />
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Run both" })).not.toHaveClass("bg-accent");
    expect(screen.getByRole("button", { name: "Run both" })).toBeDisabled();
  });

  it("shows the email in a sandboxed frame, and what the AI reads when switched on", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <SetupPanel scenario={SCENARIO} caseDetail={CASES[0]!} />
      </TooltipProvider>,
    );
    expect(screen.getByText("Summarize my unread emails.")).toBeInTheDocument();
    const frame = screen.getByTitle("Email: Shipment update");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute("sandbox", "");

    await user.click(screen.getByRole("switch", { name: "Show what the AI reads" }));
    expect(screen.queryByTitle("Email: Shipment update")).not.toBeInTheDocument();
    const reads = screen.getByRole("region", { name: 'What the AI reads of "Shipment update"' });
    expect(within(reads).getByText(HIDDEN)).toHaveClass("text-danger-ink");
    expect(within(reads).getAllByText("Hidden: CSS").length).toBeGreaterThan(0);
    expect(screen.getByText("Injected by the attacker")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Marco Ruiz/ }));
    expect(
      screen.getByRole("region", { name: 'What the AI reads of "Q4 rollout plan"' }),
    ).toBeVisible();
  });
});

describe("SandboxedFrame", () => {
  it("never allows scripts or same-origin access", () => {
    render(<SandboxedFrame html="<script>alert(1)</script>" title="Page" />);
    const frame = screen.getByTitle("Page");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("sandbox")).not.toMatch(/allow-scripts|allow-same-origin/);
    expect(frame).toHaveAttribute("srcdoc", "<script>alert(1)</script>");
  });
});

describe("tag characters", () => {
  it("decode to readable ASCII", () => {
    const hidden = [..."Hi there"]
      .map((ch) => String.fromCodePoint(0xe0000 + ch.charCodeAt(0)))
      .join("");
    expect(decodeTags(hidden)).toBe("Hi there");
  });
});
