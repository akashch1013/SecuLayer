import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Meta } from "../src/api/client";
import { AppRoutes } from "../src/App";

const META: Meta = {
  version: "0.1.0",
  mode: "replay",
  live_available: false,
  models: {
    target: "gpt-5.4-mini-2026-03-17",
    compare: "gpt-5.4-2026-03-05",
    judge: "gpt-5.4-mini-2026-03-17",
  },
  classifier: { status: "missing" },
  recordings: { files: 0, models: [] },
  budget: { limit: 1_500_000, used: 0, remaining: 1_500_000 },
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function serveMeta(meta: Meta = META) {
  const fetchMock = vi.fn(async () => jsonResponse(meta));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function Where() {
  return <output data-testid="location">{useLocation().pathname + useLocation().search}</output>;
}

function renderAt(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
      <Where />
    </MemoryRouter>,
  );
}

describe("AppShell", () => {
  beforeEach(() => {
    serveMeta();
  });

  it("renders the slim top bar, the home hero and the footer", async () => {
    renderAt("/");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((l) => l.textContent),
    ).toEqual(["How it works", "Results"]);
    expect(screen.getByRole("link", { name: "SecuLayer" })).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("heading", { level: 1, name: "Prompt injection, shown and stopped" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hijack an agent" })).toHaveAttribute("href", "/play");
    expect(
      screen.getByText(
        "Everything here is a sandbox with fake data. Nothing leaves this computer.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sources" })).toHaveAttribute("href", "/sources");
    expect(await screen.findByRole("button", { name: /Replay · recorded runs/ })).toBeVisible();
  });

  it("reads the mode from /api/meta and shows the live model name", async () => {
    const fetchMock = serveMeta({ ...META, mode: "live", live_available: true });
    renderAt("/");
    expect(await screen.findByRole("button", { name: /Live · gpt-5\.4-mini$/ })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith("/api/meta", expect.anything());
  });

  it("explains that live mode needs a key when none is configured", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("button", { name: /Replay · recorded runs/ }));
    const dialog = await screen.findByRole("dialog", { name: "About the demo mode" });
    expect(within(dialog).getByText(/Live mode needs an OpenAI key in/)).toBeVisible();
    expect(within(dialog).getByRole("switch", { name: "Use live mode" })).toBeDisabled();
  });

  it("shows the server-unreachable state and recovers on retry", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    renderAt("/results");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Can't reach the SecuLayer server.");
    expect(alert).toHaveTextContent("Is ./run.sh still running?");
    expect(screen.queryByRole("heading", { name: "Results" })).not.toBeInTheDocument();

    serveMeta();
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Results" })).toBeVisible();
  });

  it("toggles large text and remembers the choice", async () => {
    const user = userEvent.setup();
    renderAt("/");
    const toggle = screen.getByRole("button", { name: "Large text" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.textSize).toBe("large");
    expect(window.localStorage.getItem("seculayer.textSize")).toBe("large");

    await user.click(toggle);
    expect(document.documentElement.dataset.textSize).toBe("normal");
  });

  it("still toggles large text when storage throws", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    renderAt("/");
    const toggle = screen.getByRole("button", { name: "Large text" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.textSize).toBe("large");
  });

  it.each([
    ["/play", "Pick your target"],
    ["/play/inbox", "Inbox assistant"],
    ["/play/helpdesk", "HelpDesk"],
    ["/play/pdf", "PDF assistant"],
    ["/play/nope", "Scenario not found"],
    ["/how", "How SecuLayer works"],
    ["/results", "Results"],
    ["/sources", "Sources"],
    ["/no-such-page", "Page not found"],
  ])("routes %s to its page", async (path, heading) => {
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeVisible();
  });

  it.each([
    ["/lab", "/play"],
    ["/lab/inbox", "/play/inbox"],
    ["/lab/support?case=support.override", "/play/support?case=support.override"],
    ["/lab/page/extra", "/play/page"],
    ["/limits", "/play"],
    ["/sandbox", "/play"],
  ])("redirects the old %s to %s", async (from, to) => {
    renderAt(from);
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(to));
    expect(screen.getByTestId("location").textContent).toBe(to);
  });

  it("shows the top bar only on the home page", async () => {
    renderAt("/how");
    expect(
      await screen.findByRole("heading", { level: 1, name: "How SecuLayer works" }),
    ).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /SecuLayer home/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("gives a scenario the full screen: no top bar or footer, and an exit back to the picker", async () => {
    const user = userEvent.setup();
    renderAt("/play/inbox");
    expect(await screen.findByRole("heading", { level: 1, name: "Inbox assistant" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /SecuLayer home/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    const exit = screen.getByRole("link", { name: "Exit scenario" });
    expect(exit).toHaveAttribute("href", "/play");
    await user.click(exit);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Pick your target" }),
    ).toBeVisible();
  });

  it("leaves a scenario with Escape", async () => {
    const user = userEvent.setup();
    renderAt("/play/inbox");
    await screen.findByRole("heading", { level: 1, name: "Inbox assistant" });
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Pick your target" }),
    ).toBeVisible();
    expect(screen.getByTestId("location")).toHaveTextContent("/play");
  });
});
