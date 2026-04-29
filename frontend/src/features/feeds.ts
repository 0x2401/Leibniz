import {
  listFeeds,
  patchFeedTitle,
  removeFeed,
  type FeedRow,
} from "../api";
import { thrownMessage } from "../lib/errors";
import { readerState } from "../state";
import { StatusMsg } from "../ui/messages";
import { clearStatusIfStill, setSyncStatus } from "../ui/status";
import { els } from "../ui/dom";

function makeActionButton(
  className: string,
  title: string,
  text: string,
  onClick: () => void
): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.title = title;
  b.textContent = text;
  b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick();
  });
  return b;
}

export async function loadFeeds(
  onRefresh: () => void | Promise<void>
): Promise<void> {
  const feeds = await listFeeds();
  const { feedErrorById, selectedFeedId } = readerState;
  feedErrorById.clear();
  els.feedList.innerHTML = "";

  const allLi = document.createElement("li");
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className =
    selectedFeedId === null ? "all-btn active" : "all-btn";
  allBtn.textContent = "All items";
  allBtn.addEventListener("click", () => {
    readerState.selectedFeedId = null;
    void onRefresh();
  });
  allLi.appendChild(allBtn);
  els.feedList.appendChild(allLi);

  for (const f of feeds) {
    appendFeedRow(f, selectedFeedId, onRefresh);
  }
}

function appendFeedRow(
  f: FeedRow,
  selectedFeedId: number | null,
  onRefresh: () => void | Promise<void>
): void {
  const label = f.title ?? f.url;
  const { feedErrorById } = readerState;
  if (f.last_error) {
    feedErrorById.set(f.id, f.last_error);
  }

  const sel = document.createElement("button");
  sel.type = "button";
  sel.className = "feed-select";
  sel.textContent = label;
  sel.dataset.feedId = String(f.id);
  if (selectedFeedId === f.id) {
    sel.classList.add("active");
  }
  if (f.last_error) {
    sel.classList.add("feed-select--error");
    sel.title = f.last_error;
  }
  sel.addEventListener("click", () => {
    readerState.selectedFeedId = f.id;
    void onRefresh();
  });

  const actions = document.createElement("div");
  actions.className = "feed-actions";
  actions.appendChild(
    makeActionButton("feed-rename", "Rename", "✎", () => {
      void renameFeed(f.id, label, onRefresh);
    })
  );
  actions.appendChild(
    makeActionButton("feed-delete", "Remove", "×", () => {
      void deleteFeed(f.id, onRefresh);
    })
  );

  const li = document.createElement("li");
  li.className = "feed-row";
  li.appendChild(sel);
  if (f.last_error) {
    const flag = document.createElement("span");
    flag.className = "feed-error-flag";
    flag.textContent = "!";
    flag.title = f.last_error;
    li.appendChild(flag);
  }
  li.appendChild(actions);
  els.feedList.appendChild(li);
}

export async function renameFeed(
  feedId: number,
  currentLabel: string,
  onRefresh: () => void | Promise<void>
): Promise<void> {
  const name = window.prompt("Subscription name:", currentLabel);
  if (name === null) {
    return;
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return;
  }
  setSyncStatus(StatusMsg.renaming);
  try {
    await patchFeedTitle(feedId, trimmed);
    await onRefresh();
    setSyncStatus(StatusMsg.renamed);
    clearStatusIfStill(StatusMsg.renamed);
  } catch (err) {
    setSyncStatus(thrownMessage(err));
  }
}

export async function deleteFeed(
  feedId: number,
  onRefresh: () => void | Promise<void>
): Promise<void> {
  if (!window.confirm("Remove this subscription and its saved articles?")) {
    return;
  }
  setSyncStatus(StatusMsg.removing);
  try {
    await removeFeed(feedId);
    if (readerState.selectedFeedId === feedId) {
      readerState.selectedFeedId = null;
    }
    await onRefresh();
    setSyncStatus(StatusMsg.removed);
    clearStatusIfStill(StatusMsg.removed);
  } catch (err) {
    setSyncStatus(thrownMessage(err));
  }
}
