export type JsonValue =
  | null
  | string
  | number
  | boolean
  | readonly JsonValue[]
  | JsonObject;

export type JsonObject = { readonly [k: string]: JsonValue };

export function isJsonObject(v: JsonValue): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

type JsonRoot = string | number | boolean | null | object;

export function parseJsonText(text: string): JsonValue | null {
  let root: JsonRoot;
  try {
    root = JSON.parse(text) as JsonRoot;
  } catch {
    return null;
  }
  return toJsonValue(root);
}

function toJsonValue(v: JsonRoot): JsonValue {
  if (v === null) {
    return null;
  }
  if (
    typeof v === "string" ||
    typeof v === "number" ||
    typeof v === "boolean"
  ) {
    return v;
  }
  if (Array.isArray(v)) {
    return v.map((el) => toJsonValue(el as JsonRoot));
  }
  const o: { [k: string]: JsonValue } = {};
  for (const key of Object.keys(v)) {
    const val = (v as Record<string, JsonRoot>)[key];
    o[key] = toJsonValue(val as JsonRoot);
  }
  return o;
}

export function readErrorFromJson(data: JsonValue): string | null {
  if (!isJsonObject(data)) {
    return null;
  }
  const err = data["error"];
  return typeof err === "string" ? err : null;
}

export function readDeletedCount(data: JsonValue): number | null {
  if (!isJsonObject(data)) {
    return null;
  }
  const d = data["deleted"];
  return typeof d === "number" && Number.isFinite(d) ? d : null;
}
