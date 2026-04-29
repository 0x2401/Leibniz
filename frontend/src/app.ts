import { addFeed, clearAllItems, postSync } from "./api";
import { thrownMessage } from "./lib/errors";
import { loadFeeds } from "./features/feeds";
import { bindLoadMore, loadItems } from "./features/items";
import {
  clearedArticles,
  StatusMsg,
  apiErrorFromThrown,
  subscriptionSavedSyncFailed,
} from "./ui/messages";
import {
  clearStatusIfStill,
  getSyncStatus,
  setSyncStatus,
} from "./ui/status";
import {
  applySyncModeFromStorage,
  formatSyncFailureSummary,
  getSyncMode,
  scheduleIntervalSync,
  setSyncMode,
  type SyncMode,
} from "./sync/syncMode";
import { els } from "./ui/dom";

export async function refreshLists(): Promise<void> {
  await loadFeeds(refreshLists);
  await loadItems();
}

export async function doSync(quiet?: boolean): Promise<void> {
  els.syncNow.disabled = true;
  try {
    if (!quiet) {
      setSyncStatus(StatusMsg.syncing);
    }
    const failures = await postSync();
    await refreshLists();
    if (failures.length > 0) {
      setSyncStatus(formatSyncFailureSummary(failures));
    } else if (!quiet) {
      setSyncStatus(StatusMsg.done);
      clearStatusIfStill(StatusMsg.done);
    }
  } catch (e) {
    setSyncStatus(apiErrorFromThrown(e));
  } finally {
    els.syncNow.disabled = false;
  }
}

function bindForm(): void {
  els.addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("feed-url");
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const url = input.value.trim();
    if (!url) {
      return;
    }
    setSyncStatus(StatusMsg.adding);
    void (async () => {
      try {
        const row = await addFeed(url);
        input.value = "";
        await refreshLists();
        const lastErr = row.last_error;
        if (lastErr) {
          setSyncStatus(subscriptionSavedSyncFailed(lastErr));
        } else {
          setSyncStatus(StatusMsg.added);
          clearStatusIfStill(StatusMsg.added);
        }
      } catch (err) {
        setSyncStatus(thrownMessage(err));
      }
    })();
  });
}

function bindSyncControls(): void {
  els.syncNow.addEventListener("click", () => {
    void doSync(false);
  });

  els.clearItems.addEventListener("click", () => {
    if (
      !window.confirm(
        "Remove all cached articles? Subscriptions are kept. Use Sync to fetch again."
      )
    ) {
      return;
    }
    setSyncStatus(StatusMsg.clearing);
    void (async () => {
      try {
        const n = await clearAllItems();
        await refreshLists();
        const msg = clearedArticles(n);
        setSyncStatus(msg);
        clearStatusIfStill(msg);
      } catch (e) {
        setSyncStatus(apiErrorFromThrown(e));
      }
    })();
  });

  els.syncModes.forEach((r) => {
    r.addEventListener("change", () => {
      const checked = document.querySelector<HTMLInputElement>(
        'input[name="sync-mode"]:checked'
      );
      if (!checked) {
        return;
      }
      const mode = checked.value;
      if (mode !== "manual" && mode !== "interval") {
        return;
      }
      const syncMode: SyncMode = mode;
      setSyncMode(syncMode);
      scheduleIntervalSync(doSync);
      const hint = StatusMsg.autoSyncHint;
      setSyncStatus(getSyncMode() === "interval" ? hint : "");
      setTimeout(() => {
        if (getSyncStatus() === hint) {
          setSyncStatus("");
        }
      }, 2500);
    });
  });
}

applySyncModeFromStorage(doSync);
bindForm();
bindSyncControls();
bindLoadMore();
void refreshLists();
