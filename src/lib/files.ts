import { invokeCmd, isTauri } from "./native";

export type Filter = { name: string; extensions: string[] };

/** OpenFileDialog: путь к выбранному файлу или null. */
export async function pickFile(title: string, filters: Filter[]): Promise<string | null> {
  if (!isTauri) throw new Error("Выбор файла доступен только в приложении");
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ title, multiple: false, directory: false, filters });
  return typeof r === "string" ? r : null;
}

/** SaveFileDialog + File.WriteAllText. */
export async function saveTextFile(content: string, filters: Filter[], defaultPath?: string): Promise<boolean> {
  const path = await pickSavePath(filters, defaultPath);
  if (!path) return false;
  await invokeCmd("write_file_base64", { path, data: btoa(unescape(encodeURIComponent(content))) });
  return true;
}
export async function saveBinaryFile(bytes: Uint8Array, filters: Filter[], defaultPath?: string): Promise<boolean> {
  const path = await pickSavePath(filters, defaultPath);
  if (!path) return false;
  await invokeCmd("write_file_base64", { path, data: bytesToBase64(bytes) });
  return true;
}
async function pickSavePath(filters: Filter[], defaultPath?: string) {
  if (!isTauri) throw new Error("Сохранение файла доступно только в приложении");
  const { save } = await import("@tauri-apps/plugin-dialog");
  return save({ filters, defaultPath });
}

export const fileSize = (path: string) => invokeCmd<number | null>("file_size", { path });
/** Чтение фрагмента файла (base64). */
export const readFileChunk = (path: string, pos: number, len: number) => invokeCmd<string>("read_file_chunk", { path, pos, len });
export const readFileBase64 = (path: string) => invokeCmd<string>("read_file_chunk", { path, pos: 0, len: 0 });

export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
