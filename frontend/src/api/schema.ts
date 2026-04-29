import type { JsonObject, JsonValue } from "../lib/json";
import { isJsonObject } from "../lib/json";

export interface FeedRow {
  id: number;
  url: string;
  title: string | null;
  created_at: string;
  last_sync_at: string | null;
  user_renamed: number;
  last_error: string | null;
}

export interface ItemRow {
  id: number;
  feed_id: number;
  title: string | null;
  link: string;
  summary: string | null;
  published_at: string | null;
  fetched_at: string;
  feed_title: string | null;
  feed_url: string;
}

export interface ItemsPage {
  items: ItemRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface SyncFailure {
  feed_id: number;
  url: string;
  error: string;
}

export function tryFeedRow(v: JsonObject): FeedRow | null {
  const id = v["id"];
  const url = v["url"];
  const title = v["title"];
  const created_at = v["created_at"];
  const last_sync_at = v["last_sync_at"];
  const user_renamed = v["user_renamed"];
  const last_error = v["last_error"];
  if (typeof id !== "number" || !Number.isFinite(id)) {
    return null;
  }
  if (typeof url !== "string") {
    return null;
  }
  if (title !== null && typeof title !== "string") {
    return null;
  }
  if (typeof created_at !== "string") {
    return null;
  }
  if (last_sync_at !== null && typeof last_sync_at !== "string") {
    return null;
  }
  if (typeof user_renamed !== "number" || !Number.isFinite(user_renamed)) {
    return null;
  }
  if (last_error !== null && typeof last_error !== "string") {
    return null;
  }
  return {
    id,
    url,
    title,
    created_at,
    last_sync_at,
    user_renamed,
    last_error,
  };
}

export function tryItemRow(v: JsonObject): ItemRow | null {
  const id = v["id"];
  const feed_id = v["feed_id"];
  const title = v["title"];
  const link = v["link"];
  const summary = v["summary"];
  const published_at = v["published_at"];
  const fetched_at = v["fetched_at"];
  const feed_title = v["feed_title"];
  const feed_url = v["feed_url"];
  if (typeof id !== "number" || !Number.isFinite(id)) {
    return null;
  }
  if (typeof feed_id !== "number" || !Number.isFinite(feed_id)) {
    return null;
  }
  if (title !== null && typeof title !== "string") {
    return null;
  }
  if (typeof link !== "string") {
    return null;
  }
  if (summary !== null && typeof summary !== "string") {
    return null;
  }
  if (published_at !== null && typeof published_at !== "string") {
    return null;
  }
  if (typeof fetched_at !== "string") {
    return null;
  }
  if (feed_title !== null && typeof feed_title !== "string") {
    return null;
  }
  if (typeof feed_url !== "string") {
    return null;
  }
  return {
    id,
    feed_id,
    title,
    link,
    summary,
    published_at,
    fetched_at,
    feed_title,
    feed_url,
  };
}

export function expectItemsPage(data: JsonValue | null): ItemsPage {
  if (data === null || !isJsonObject(data)) {
    throw new Error("Invalid response");
  }
  const rawItems = data["items"];
  const total = data["total"];
  const limit = data["limit"];
  const offset = data["offset"];
  if (!Array.isArray(rawItems)) {
    throw new Error("Invalid response");
  }
  if (
    typeof total !== "number" ||
    !Number.isFinite(total) ||
    typeof limit !== "number" ||
    !Number.isFinite(limit) ||
    typeof offset !== "number" ||
    !Number.isFinite(offset)
  ) {
    throw new Error("Invalid response");
  }
  const items: ItemRow[] = [];
  for (const item of rawItems) {
    if (!isJsonObject(item)) {
      throw new Error("Invalid response");
    }
    const row = tryItemRow(item);
    if (row === null) {
      throw new Error("Invalid response");
    }
    items.push(row);
  }
  return { items, total, limit, offset };
}

export function trySyncFailure(o: JsonObject): SyncFailure | null {
  const feedId = o["feed_id"];
  const url = o["url"];
  const err = o["error"];
  if (typeof feedId !== "number" || !Number.isFinite(feedId)) {
    return null;
  }
  if (typeof url !== "string") {
    return null;
  }
  if (typeof err !== "string") {
    return null;
  }
  return { feed_id: feedId, url, error: err };
}

export type ParsedFeedRow = JsonObject & FeedRow;

export function isFeedRow(v: JsonObject): v is ParsedFeedRow {
  return tryFeedRow(v) !== null;
}
