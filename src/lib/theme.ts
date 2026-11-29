/** Тема оформления: системная / светлая / тёмная (GitHub Primer). Хранится в localStorage — это настройка вида, не данные. */
export type Theme = "system" | "light" | "dark";
const KEY = "fca.theme";
const listeners = new Set<() => void>();

function read(): Theme {
  try { const v = localStorage.getItem(KEY); if (v === "light" || v === "dark") return v; } catch { /* нет storage */ }
  return "system";
}
let current: Theme = read();

function apply(t: Theme) {
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme; else root.dataset.theme = t;
}

/** Вызывается до первого рендера, чтобы не было вспышки светлой темы. */
export function initTheme() { apply(current); }

export const theme = {
  get: () => current,
  set(t: Theme) {
    current = t;
    try { if (t === "system") localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch { /* нет storage */ }
    apply(t);
    listeners.forEach((l) => l());
  },
  /** Системная → светлая → тёмная → системная. */
  cycle() { theme.set(current === "system" ? "light" : current === "light" ? "dark" : "system"); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

export const THEME_LABEL: Record<Theme, string> = { system: "системная", light: "светлая", dark: "тёмная" };
