import { FN_RECORD_TYPES, FN_TAGS, type FnFieldType } from "./fnTags";

/* Порт Commons.Fiscal: FnRecord / TLVField / STLVField (little-endian, как Helper.bytesToUShort). */

const u16 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8)) & 0xffff;
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const w16 = (v: number) => [v & 0xff, (v >> 8) & 0xff];
const w32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];

export const tagName = (tag: number) => FN_TAGS[tag]?.name ?? String(tag);
export function fieldType(tag: number): FnFieldType {
  const t = FN_TAGS[tag];
  if (!t) throw new Error(`The given key '${tag}' was not present in the dictionary.`);
  return t.type;
}
export const fieldLength = (tag: number) => FN_TAGS[tag]?.length ?? 0;

function bytesToBig(b: Uint8Array): bigint {
  let v = 0n;
  for (let i = b.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[i]);
  return v;
}
function bigToBytes(v: bigint): number[] {
  if (v < 0n) throw new Error("Отрицательные значения не поддерживаются");
  if (v === 0n) return [0];
  const out: number[] = [];
  while (v > 0n) { out.push(Number(v & 0xffn)); v >>= 8n; }
  return out;
}

/** FVLN: decimal = mantissa / 10^scale */
export interface FDecimal { mantissa: bigint; scale: number }
export const fdecToString = (d: FDecimal) => {
  const s = d.mantissa.toString().padStart(d.scale + 1, "0");
  return d.scale ? `${s.slice(0, -d.scale)}.${s.slice(-d.scale)}` : s;
};
export function fdecFromString(s: string): FDecimal {
  const t = s.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) throw new Error("Input string was not in a correct format.");
  const [i, f = ""] = t.split(".");
  return { mantissa: BigInt(i + f), scale: f.length };
}

export type FieldValue = number | bigint | FDecimal | Date | string | Uint8Array;

export class TLVField {
  constructor(public tag: number, public length: number, public value: FieldValue, public data: Uint8Array) {}
  static make(tag: number, type: FnFieldType, value: FieldValue): TLVField {
    switch (type) {
      case "BYTE": return new TLVField(tag, 1, value, new Uint8Array([Number(value) & 0xff]));
      case "UINT16": return new TLVField(tag, 2, value, new Uint8Array(w16(Number(value))));
      case "UINT32": return new TLVField(tag, 4, value, new Uint8Array(w32(Number(value))));
      case "BITMASK": return fieldLength(tag) !== 1 ? TLVField.make(tag, "UINT16", value) : TLVField.make(tag, "BYTE", value);
      case "VLN": {
        const a = bigToBytes(BigInt(value as bigint));
        if (a.length > 6) throw new Error(`Длина поля ${tagName(tag)} не может превышать 6 байт, текущая длина - ${a.length}`);
        return new TLVField(tag, a.length, value, new Uint8Array(a));
      }
      case "FVLN": {
        const d = value as FDecimal;
        const a = [d.scale, ...bigToBytes(d.mantissa)];
        if (a.length > 8) throw new Error(`Длина поля ${tagName(tag)} не может превышать 8 байт, текущая длина - ${a.length}`);
        return new TLVField(tag, a.length, value, new Uint8Array(a));
      }
      case "UNIXTIME": return new TLVField(tag, 4, value, new Uint8Array(w32(Math.trunc((value as Date).getTime() / 1000))));
      case "STRING": {
        let a = new TextEncoder().encode(value as string);
        const len = fieldLength(tag);
        if (a.length > len) a = a.subarray(0, len);
        return new TLVField(tag, a.length, value, a);
      }
      case "BYTEARRAY": {
        const a = value as Uint8Array;
        if (a.length > fieldLength(tag)) throw new Error(`Длина поля ${tagName(tag)} не может превышать ${fieldLength(tag)} байт, текущая длина - ${a.length}`);
        return new TLVField(tag, a.length, a, a);
      }
      default: throw new Error("Неподдерживаемый тип поля");
    }
  }
  static fromBuffer(buf: Uint8Array, offset: number, size: number): TLVField {
    const tag = u16(buf, offset);
    const a = buf.slice(offset + 4, offset + 4 + size);
    if (a.length < size) throw new Error("Offset and length were out of bounds for the array or count is greater than the number of elements from index to the end of the source collection.");
    let v: FieldValue;
    switch (fieldType(tag)) {
      case "BYTE": v = a[0]; break;
      case "STRING": v = new TextDecoder().decode(a); break;
      case "BYTEARRAY": v = a; break;
      case "BITMASK": v = fieldLength(tag) !== 1 ? u16(a, 0) : a[0]; break;
      case "UNIXTIME": v = new Date(u32(a, 0) * 1000); break;
      case "UINT16": v = u16(a, 0); break;
      case "UINT32": v = u32(a, 0); break;
      case "VLN": v = bytesToBig(a); break;
      case "FVLN": v = { scale: a[0], mantissa: bytesToBig(a.subarray(1)) }; break;
      default: v = a;
    }
    return new TLVField(tag, size, v, a);
  }
  copyFrom(s: TLVField) { this.tag = s.tag; this.value = s.value; this.data = s.data; this.length = s.length; }
  toBytes(): number[] { return [...w16(this.tag), ...w16(this.length), ...this.data]; }
  getSize(): number { return this.length + 4; }
}

export class STLVField {
  fields: BinaryField[] = [];
  constructor(public tag: number) {}
  static fromBuffer(buf: Uint8Array, offset: number, size: number): STLVField {
    const f = new STLVField(u16(buf, offset));
    if (size <= 4) return f;
    offset += 4;
    let n = 0;
    do {
      const x = makeFieldFromBuffer(buf, offset);
      if (!x) break;
      f.fields.push(x);
      n += x.getSize();
      offset += x.getSize();
    } while (offset < buf.length && n < size);
    return f;
  }
  private getLength(): number { return this.fields.reduce((s: number, f: BinaryField): number => s + f.getSize(), 0) & 0xffff; }
  toBytes(): number[] { return [...w16(this.tag), ...w16(this.getLength()), ...this.fields.flatMap((f) => f.toBytes())]; }
  getSize(): number { return (this.getLength() + 4) & 0xffff; }
}

export type BinaryField = TLVField | STLVField;

export function makeFieldFromBuffer(buf: Uint8Array, offset: number): BinaryField | null {
  if (!buf || buf.length + offset < 4) return null;
  const tag = u16(buf, offset);
  if (tag === 0) return null;
  const size = u16(buf, offset + 2);
  return fieldType(tag) === "STLV" ? STLVField.fromBuffer(buf, offset, size) : TLVField.fromBuffer(buf, offset, size);
}

export class FnRecord {
  fields: BinaryField[] = [];
  signature = new Uint8Array(8);
  constructor(public type: number) {}
  get typeName() { return FN_RECORD_TYPES[this.type] ?? String(this.type); }
  static deserialize(buf: Uint8Array, includeSignature: boolean): FnRecord {
    const sig = includeSignature ? 8 : 0;
    const r = new FnRecord(u16(buf, 0));
    const len = u16(buf, 2);
    let off = 4;
    if (buf.length > 4 + sig) {
      for (let f = makeFieldFromBuffer(buf, off); f != null; f = makeFieldFromBuffer(buf, off)) {
        r.fields.push(f);
        off += f.getSize();
        if (off - 4 >= len) break;
      }
    }
    if (includeSignature) r.signature = buf.slice(off, off + 8);
    return r;
  }
  getTLV(tag: number) { return this.fields.find((f): f is TLVField => f instanceof TLVField && f.tag === tag) ?? null; }
  setSignature(data: Uint8Array, offset: number) { this.signature = data.slice(offset, offset + 8); }
  serialize(writeHeader: boolean, writeSignature: boolean): Uint8Array {
    const len = this.fields.reduce((s, f) => s + f.getSize(), 0) & 0xffff;
    const out: number[] = [];
    if (writeHeader) out.push(...w16(this.type), ...w16(len));
    for (const f of this.fields) out.push(...f.toBytes());
    if (writeSignature) out.push(...this.signature);
    return new Uint8Array(out);
  }
}

export const bytesToHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).toUpperCase().padStart(2, "0")).join("");
export function hexToBytes(s: string): Uint8Array {
  let h = (s ?? "").trim();
  if (!h) return new Uint8Array();
  if (h.startsWith("0x")) h = h.slice(2);
  if (h.length % 2 === 1) throw new Error("Invalid hexadecimal String supplied.");
  if (!/^[0-9a-f]*$/i.test(h)) throw new Error("Could not find any recognizable digits.");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < h.length; i += 2) out[i / 2] = parseInt(h.slice(i, i + 2), 16);
  return out;
}
