import { thrownMessage } from "../lib/errors";

export const StatusMsg = {
  syncing: "Syncing…",
  done: "Done.",
  adding: "Adding…",
  added: "Added.",
  clearing: "Clearing…",
  renaming: "Renaming…",
  renamed: "Renamed.",
  removing: "Removing…",
  removed: "Removed.",
  autoSyncHint: "Auto sync every 15 min.",
} as const;

export function clearedArticles(n: number): string {
  return `Cleared ${n} article(s).`;
}

export function subscriptionSavedSyncFailed(lastError: string): string {
  return "Subscription saved; sync failed: " + lastError;
}

export function apiErrorFromThrown(thrown: unknown): string {
  return "Error: " + thrownMessage(thrown);
}
