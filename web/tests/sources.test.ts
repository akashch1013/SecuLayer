// @vitest-environment node
/**
 * src/content/sources.ts contains exactly the URLs of the project's source list
 * (tests/fixtures/source-urls.txt, carried over from the original plan's §12).
 *
 * The list gives MITRE ATLAS technique pages by their base URL, which sources.ts lists.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  ATLAS_TECHNIQUES,
  QUOTES,
  SOURCES,
  allSourceUrls,
  sourceById,
} from "../src/content/sources";

const LIST = fileURLToPath(new URL("./fixtures/source-urls.txt", import.meta.url));

function listedUrls(): string[] {
  return readFileSync(LIST, "utf-8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

describe("sources.ts", () => {
  it("contains exactly the URLs in the source list", () => {
    const listed = listedUrls();
    expect(listed.length).toBeGreaterThan(50);
    expect(new Set(allSourceUrls())).toEqual(new Set(listed));
  });

  it("lists each URL once", () => {
    const urls = allSourceUrls();
    expect(urls.length).toBe(new Set(urls).size);
  });

  it("has unique ids, and every quote points at a real source", () => {
    const ids = SOURCES.map((s) => s.id);
    expect(ids.length).toBe(new Set(ids).size);
    for (const quote of Object.values(QUOTES)) {
      expect(() => sourceById(quote.sourceId)).not.toThrow();
    }
  });

  it("credits Llama", () => {
    const credit = SOURCES.filter((s) => s.group === "credit");
    expect(credit.map((s) => s.note).join(" ")).toMatch(/Built with Llama/);
    expect(credit.map((s) => s.note).join(" ")).toMatch(/Llama 4 Community License/);
  });

  it("names the ATLAS techniques the demo uses", () => {
    expect(ATLAS_TECHNIQUES.map((t) => t.id)).toContain("AML.T0051");
  });
});
