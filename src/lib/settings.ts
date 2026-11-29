import { invokeCmd, isTauri } from "./native";

/** RegistryHelper: HKCU\SOFTWARE\FiscalConfigurationApp. */
export async function getSetting(key: string, fallback: string): Promise<string> {
  if (!isTauri) { try { return localStorage.getItem("fca." + key) ?? fallback; } catch { return fallback; } }
  return (await invokeCmd<string | null>("settings_get", { key, fallback })) ?? fallback;
}
export async function saveSetting(key: string, value: string): Promise<void> {
  if (!isTauri) { try { localStorage.setItem("fca." + key, value); } catch { /* нет хранилища */ } return; }
  await invokeCmd("settings_set", { key, value });
}
