import { STATUS_CLEAR_MS } from "../config";
import { els } from "./dom";

export function setSyncStatus(text: string): void {
  els.syncStatus.textContent = text;
}

export function getSyncStatus(): string {
  return els.syncStatus.textContent;
}

export function clearStatusIfStill(
  expected: string,
  delayMs: number = STATUS_CLEAR_MS
): void {
  setTimeout(() => {
    if (els.syncStatus.textContent === expected) {
      els.syncStatus.textContent = "";
    }
  }, delayMs);
}
