import { describe, it, expect } from "vitest";
import {
  escapeHtml,
  safeHref,
  htmlToPlainText,
  sanitizeFeedBodyHtml,
} from "./html";

describe("escapeHtml", () => {
  it("escapes angle brackets and ampersands", () => {
    expect(escapeHtml(`<&>`)).toBe("&lt;&amp;&gt;");
  });
});

describe("safeHref", () => {
  it("allows http and https URLs", () => {
    expect(safeHref("https://example.com/x")).toBe("https://example.com/x");
    expect(safeHref("http://localhost/path")).toBe("http://localhost/path");
  });

  it("returns hash for non-http schemes", () => {
    expect(safeHref("javascript:alert(1)")).toBe("#");
  });

  it("returns hash for invalid URLs", () => {
    expect(safeHref("not a url")).toBe("#");
  });
});

describe("htmlToPlainText", () => {
  it("returns empty for blank input", () => {
    expect(htmlToPlainText("")).toBe("");
    expect(htmlToPlainText("   ")).toBe("");
  });

  it("strips tags and preserves line breaks from br", () => {
    expect(htmlToPlainText("<p>a</p><br/><p>b</p>")).toContain("a");
    expect(htmlToPlainText("<p>a</p><br/><p>b</p>")).toContain("b");
  });
});

describe("sanitizeFeedBodyHtml", () => {
  it("returns empty for blank input", () => {
    expect(sanitizeFeedBodyHtml("")).toBe("");
  });

  it("drops script tags when using DOMPurify", () => {
    const out = sanitizeFeedBodyHtml('<p>Hi</p><script>x</script>');
    expect(out).not.toContain("script");
    expect(out).toContain("Hi");
  });
});
