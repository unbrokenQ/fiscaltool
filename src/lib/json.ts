export type J = Record<string, any>;

const missing = (key: string) => new Error(`Key ${key} is missing`);

export const has = (o: J | null | undefined, key: string): boolean =>
  !!o && Object.prototype.hasOwnProperty.call(o, key);

export function getString(o: J, key: string): string {
  if (!has(o, key)) throw missing(key);
  const v = o[key];
  return v == null ? (v as any) : typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
}
export function getInt(o: J, key: string): number {
  if (!has(o, key)) throw missing(key);
  const n = typeof o[key] === "string" ? parseInt(o[key], 10) : Number(o[key]);
  if (!Number.isFinite(n)) throw new Error(`Key ${key} is not a number`);
  return Math.trunc(n);
}
export function getDecimal(o: J, key: string): number {
  if (!has(o, key)) throw missing(key);
  const v = o[key];
  return typeof v === "string" ? parseFloat(v.replace(",", ".")) : Number(v);
}
export function getBool(o: J, key: string): boolean {
  if (!has(o, key)) throw missing(key);
  const v = o[key];
  if (typeof v === "string") return v.toLowerCase() === "true";
  return !!v;
}
export function getArray(o: J, key: string): any[] {
  if (!has(o, key)) throw missing(key);
  return (o[key] ?? []) as any[];
}
export function getObject(o: J, key: string, requireValue = true): J | null {
  if (!has(o, key)) {
    if (!requireValue) return null;
    throw missing(key);
  }
  return o[key] as J;
}
/** JToken.Value<bool>/Value<T>: отсутствующий ключ → значение по умолчанию. */
export const valueBool = (o: J, key: string): boolean => !!o?.[key];

/** JObject.ToString() из Newtonsoft (Formatting.Indented). */
export const toJsonText = (o: unknown): string => JSON.stringify(o, null, 2);

export function stripStatus(o: J): J {
  const r = { ...o };
  for (const k of ["status", "extCode", "extCode2", "errorMessage"]) delete r[k];
  return r;
}

/** TimeSpan "hh:mm:ss" ↔ "HH:mm". */
export function parseTime(s: string): string {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s ?? "");
  if (!m) throw new Error(`Bad time ${s}`);
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}
export const timeToString = (hhmm: string): string => `${hhmm || "00:00"}:00`;

export function dateToStringShort(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const deepClone = <T,>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)));

/* JToken.Value<T>(key): отсутствующий ключ или null → значение по умолчанию. */
export const vStr = (o: J | null | undefined, key: string): string | null => {
  const v = o?.[key];
  return v == null ? null : typeof v === "object" ? JSON.stringify(v) : String(v);
};
export const vInt = (o: J | null | undefined, key: string): number => {
  const v = o?.[key];
  if (v == null) return 0;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Could not convert '${v}' to Int32`);
  return Math.trunc(n);
};
export const vNum = (o: J | null | undefined, key: string): number => {
  const v = o?.[key];
  return v == null ? 0 : Number(v);
};
export const vBool = (o: J | null | undefined, key: string): boolean => {
  const v = o?.[key];
  return typeof v === "string" ? v.toLowerCase() === "true" : !!v;
};
/** JObject.GetValue(key).ToString(): отсутствующий ключ → NullReferenceException. */
export const req = (o: J, key: string): string => {
  if (o == null || o[key] === undefined) throw new Error("Object reference not set to an instance of an object.");
  return vStr(o, key) ?? "";
};
/** int.Parse */
export function parseIntStrict(s: string): number {
  const t = (s ?? "").trim();
  if (!/^[+-]?\d+$/.test(t)) throw new Error("Input string was not in a correct format.");
  return parseInt(t, 10);
}
