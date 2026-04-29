import type { JsonValue } from "../lib/json";
import {
  isJsonObject,
  parseJsonText,
  readDeletedCount,
  readErrorFromJson,
} from "../lib/json";
import type { FeedRow, ItemRow, SyncFailure } from "./schema";
import {
  tryFeedRow,
  tryItemRow,
  trySyncFailure,
} from "./schema";

async function readResponseBody(res: Response): Promise<JsonValue | null> {
  const text = await res.text();
  if (!text) {
    return null;
  }
  return parseJsonText(text);
}

async function requestJson(
  path: string,
  init?: RequestInit
): Promise<JsonValue | null> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  const data = await readResponseBody(res);
  if (!res.ok) {
    const msg = data !== null ? readErrorFromJson(data) : null;
    throw new Error(msg ?? res.statusText);
  }
  return data;
}

function expectFeedArray(data: JsonValue | null): FeedRow[] {
  if (data === null || !Array.isArray(data)) {
    throw new Error("Invalid response");
  }
  const out: FeedRow[] = [];
  for (const item of data) {
    if (!isJsonObject(item)) {
      throw new Error("Invalid response");
    }
    const row = tryFeedRow(item);
    if (row === null) {
      throw new Error("Invalid response");
    }
    out.push(row);
  }
  return out;
}

function expectItemArray(data: JsonValue | null): ItemRow[] {
  if (data === null || !Array.isArray(data)) {
    throw new Error("Invalid response");
  }
  const out: ItemRow[] = [];
  for (const item of data) {
    if (!isJsonObject(item)) {
      throw new Error("Invalid response");
    }
    const row = tryItemRow(item);
    if (row === null) {
      throw new Error("Invalid response");
    }
    out.push(row);
  }
  return out;
}

function expectFeedRow(data: JsonValue | null): FeedRow {
  if (data === null || !isJsonObject(data)) {
    throw new Error("Invalid response");
  }
  const row = tryFeedRow(data);
  if (row === null) {
    throw new Error("Invalid response");
  }
  return row;
}

function expectPostSyncResponse(data: JsonValue | null): SyncFailure[] {
  if (data === null || !isJsonObject(data) || data["ok"] !== true) {
    throw new Error("Invalid response");
  }
  const raw = data["errors"];
  if (!Array.isArray(raw)) {
    throw new Error("Invalid response");
  }
  const out: SyncFailure[] = [];
  for (const item of raw) {
    if (!isJsonObject(item)) {
      throw new Error("Invalid response");
    }
    const sf = trySyncFailure(item);
    if (sf === null) {
      throw new Error("Invalid response");
    }
    out.push(sf);
  }
  return out;
}

function expectClearResponse(data: JsonValue | null): number {
  if (data === null || !isJsonObject(data) || data["ok"] !== true) {
    throw new Error("Invalid response");
  }
  const n = readDeletedCount(data);
  if (n === null) {
    throw new Error("Invalid response");
  }
  return n;
}

export async function listFeeds(): Promise<FeedRow[]> {
  const data = await requestJson("/api/feeds");
  return expectFeedArray(data);
}

export async function addFeed(url: string): Promise<FeedRow> {
  const data = await requestJson("/api/feeds", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
  return expectFeedRow(data);
}

export async function patchFeedTitle(
  feedId: number,
  title: string
): Promise<FeedRow> {
  const data = await requestJson(`/api/feeds/${feedId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
  return expectFeedRow(data);
}

export async function removeFeed(feedId: number): Promise<void> {
  const data = await requestJson(`/api/feeds/${feedId}`, { method: "DELETE" });
  if (data === null || !isJsonObject(data) || data["ok"] !== true) {
    throw new Error("Invalid response");
  }
}

export async function listItems(feedId: number | null): Promise<ItemRow[]> {
  const q = feedId !== null ? `?feed_id=${feedId}` : "";
  const data = await requestJson(`/api/items${q}`);
  return expectItemArray(data);
}

export async function clearAllItems(): Promise<number> {
  const data = await requestJson("/api/items/clear", { method: "POST" });
  return expectClearResponse(data);
}

export async function postSync(): Promise<SyncFailure[]> {
  const data = await requestJson("/api/sync", { method: "POST" });
  return expectPostSyncResponse(data);
}
