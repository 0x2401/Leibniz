import { listItems, type ItemRow } from "../api";
import { escapeHtml, safeHref, sanitizeFeedBodyHtml } from "../lib/html";
import { readerState } from "../state";
import { els } from "../ui/dom";

function formatDate(it: ItemRow): string {
  if (!it.published_at && !it.fetched_at) {
    return "";
  }
  return new Date(it.published_at ?? it.fetched_at).toLocaleString();
}

function renderItemRow(it: ItemRow): string {
  const title = escapeHtml(it.title ?? "(no title)");
  const feedLabel = escapeHtml(it.feed_title ?? it.feed_url ?? "");
  const bodyHtml = it.summary ? sanitizeFeedBodyHtml(it.summary) : "";
  const dateStr = formatDate(it);
  const href = escapeHtml(safeHref(it.link));

  const meta = `<div class="item-meta"><span class="feed-name">${feedLabel}</span>${
    dateStr ? " · " + escapeHtml(dateStr) : ""
  }</div>`;

  const snippet = bodyHtml
    ? `<div class="item-snippet">${bodyHtml}</div>`
    : "";

  return `<a class="title" href="${href}" target="_blank" rel="noopener noreferrer">${title}</a>${meta}${snippet}`;
}

export async function loadItems(): Promise<void> {
  const banner = document.getElementById("feed-load-error-banner");
  const { selectedFeedId, feedErrorById } = readerState;
  const items = await listItems(selectedFeedId);

  if (banner) {
    const err =
      selectedFeedId !== null
        ? feedErrorById.get(selectedFeedId)
        : undefined;
    if (err) {
      banner.hidden = false;
      banner.textContent = "Could not load articles from this feed: " + err;
    } else {
      banner.hidden = true;
      banner.textContent = "";
    }
  }

  els.contentHead.textContent =
    selectedFeedId === null
      ? "All items"
      : els.feedList.querySelector(
            `button.feed-select[data-feed-id="${selectedFeedId}"]`
          )?.textContent ?? "Feed";

  els.itemList.innerHTML = "";
  for (const it of items) {
    const li = document.createElement("li");
    li.innerHTML = renderItemRow(it);
    els.itemList.appendChild(li);
  }
}
