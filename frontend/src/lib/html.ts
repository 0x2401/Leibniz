import createDOMPurify from "dompurify";

const FORBID_TAGS = [
  "img",
  "picture",
  "source",
  "svg",
  "iframe",
  "object",
  "embed",
  "video",
  "audio",
  "canvas",
  "map",
  "area",
  "input",
  "form",
  "button",
  "style",
  "link",
  "meta",
  "script",
];

const DOMPurify =
  typeof window !== "undefined" ? createDOMPurify(window) : null;

if (DOMPurify) {
  DOMPurify.addHook("afterSanitizeAttributes", (node: Element) => {
    if (node.tagName === "A" && node.hasAttribute("href")) {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

export function escapeHtml(s: string): string {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

export function safeHref(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol === "http:" || u.protocol === "https:") {
      return u.href;
    }
  } catch {
    return "#";
  }
  return "#";
}

export function htmlToPlainText(html: string): string {
  if (!html || !html.trim()) {
    return "";
  }
  try {
    const brid = html.replace(/<br\s*\/?>/gi, "\n");
    const doc = new DOMParser().parseFromString(brid, "text/html");
    let t = doc.body.textContent ?? "";
    t = t.replace(/[ \t\f\v]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    return t;
  } catch {
    return "";
  }
}

export function sanitizeFeedBodyHtml(html: string): string {
  if (!html || !html.trim()) {
    return "";
  }
  if (DOMPurify) {
    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: [...FORBID_TAGS],
      FORBID_ATTR: ["style"],
      ALLOW_DATA_ATTR: false,
    });
  }
  const plain = htmlToPlainText(html);
  if (!plain.length) {
    return "";
  }
  return plain
    .split("\n")
    .map((line) => escapeHtml(line))
    .join("<br>");
}
