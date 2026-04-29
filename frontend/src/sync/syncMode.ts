import type { SyncFailure } from "../api/schema";
import { STORAGE_KEY, INTERVAL_MS } from "../config";
import { readerState } from "../state";
import { els } from "../ui/dom";

export type SyncMode = "manual" | "interval";

export function getSyncMode(): SyncMode {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === "interval" || raw === "manual") {
    return raw;
  }
  return "manual";
}

export function setSyncMode(mode: SyncMode): void {
  localStorage.setItem(STORAGE_KEY, mode);
}

export function scheduleIntervalSync(
  doSyncQuiet: (quiet: boolean) => void | Promise<void>
): void {
  if (readerState.syncTimer) {
    clearInterval(readerState.syncTimer);
    readerState.syncTimer = null;
  }
  const checked = document.querySelector<HTMLInputElement>(
    'input[name="sync-mode"]:checked'
  );
  if (checked?.value === "interval") {
    readerState.syncTimer = setInterval(() => {
      void doSyncQuiet(true);
    }, INTERVAL_MS);
  }
}

export function applySyncModeFromStorage(
  doSyncQuiet: (quiet: boolean) => void | Promise<void>
): void {
  const mode = getSyncMode();
  els.syncModes.forEach((r) => {
    r.checked = r.value === mode;
  });
  scheduleIntervalSync(doSyncQuiet);
}

export function formatSyncFailureSummary(
  errors: readonly SyncFailure[]
): string {
  if (errors.length === 0) {
    return "";
  }
  const first = errors[0];
  if (!first) {
    return "";
  }
  let s = `Sync failed (${errors.length}): ${first.url} — ${first.error}`;
  if (errors.length > 1) {
    s += ` (+${errors.length - 1} more)`;
  }
  return s;
}
