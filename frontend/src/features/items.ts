import { listItems, type ItemRow } from "../api";
import { escapeHtml, safeHref, sanitizeFeedBodyHtml } from "../lib/html";
import { readerState } from "../state";
import { els } from "../ui/dom";

const LIMIT_ALL = 500;
const LIMIT_FEED = 200;

let itemsNextOffset = 0;
let itemsTotalCount = 0;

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

export async function loadItems(append = false): Promise<void> {
  const banner = document.getElementById("feed-load-error-banner");
  const { selectedFeedId, feedErrorById } = readerState;
  if (!append) {
    itemsNextOffset = 0;
  }
  const limit = selectedFeedId === null ? LIMIT_ALL : LIMIT_FEED;
  const page = await listItems(selectedFeedId, {
    limit,
    offset: itemsNextOffset,
  });
  itemsTotalCount = page.total;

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

  if (!append) {
    els.itemList.innerHTML = "";
  }
  for (const it of page.items) {
    const li = document.createElement("li");
    li.innerHTML = renderItemRow(it);
    els.itemList.appendChild(li);
  }

  itemsNextOffset = page.offset + page.items.length;
  const hasMore = itemsNextOffset < itemsTotalCount && page.items.length > 0;
  els.loadMoreWrap.hidden = !hasMore;
}

export function bindLoadMore(): void {
  els.loadMore.addEventListener("click", () => {
    void loadItems(true);
  });
}
