export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function invokeCmd<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) throw new Error(`Команда «${cmd}» доступна только в приложении Tauri`);
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

async function currentWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

export const TITLEBAR_HEIGHT = 32;

export const win = {
  async minimize() { if (isTauri) (await currentWindow()).minimize(); },
  async close() { if (isTauri) (await currentWindow()).close(); },
  /** Окно создаётся скрытым (tauri.conf: visible=false) и показывается после первого кадра — без белой вспышки. */
  async show() {
    if (!isTauri) return;
    const w = await currentWindow();
    await w.show();
    await w.setFocus();
  },
  /**
   * Диалог WinForms — отдельное окно и может быть больше главного. У нас диалоги внутри одного окна,
   * поэтому на время такого диалога окно расширяется. Возвращает функцию восстановления прежнего размера.
   */
  async growTo(width: number, height: number): Promise<() => Promise<void>> {
    const noop = async () => {};
    const cw = window.innerWidth, ch = window.innerHeight;
    if (!isTauri || (width <= cw && height <= ch)) return noop;
    const [{ LogicalSize }, w] = await Promise.all([import("@tauri-apps/api/dpi"), currentWindow()]);
    await w.setSize(new LogicalSize(Math.max(width, cw), Math.max(height, ch)));
    await w.center();
    return async () => { await w.setSize(new LogicalSize(cw, ch)); await w.center(); };
  },
  async setTitle(title: string) {
    document.title = title;
    if (isTauri) (await currentWindow()).setTitle(title);
  },
  /** Подгоняет окно под клиентскую область формы WinForms (ClientSize) и центрирует его. */
  async fitClient(width: number, height: number) {
    if (!isTauri) return;
    const [{ LogicalSize }, w] = await Promise.all([import("@tauri-apps/api/dpi"), currentWindow()]);
    await w.setSize(new LogicalSize(width, height + TITLEBAR_HEIGHT));
    await w.center();
  },
};

export async function commandLineArgs(): Promise<string[]> {
  return isTauri ? invokeCmd<string[]>("cli_args") : [];
}
