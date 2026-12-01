import * as React from "react";

type Entry = { id: number; node: React.ReactNode; closing: boolean; finish: () => void; cancel: () => void };

const listeners = new Set<() => void>();
let entries: Entry[] = [];
let seq = 0;
const emit = () => listeners.forEach((l) => l());

/** Запас на случай, если onOpenChangeComplete не придёт (анимации отключены и т.п.). */
const EXIT_FALLBACK_MS = 400;

/**
 * Состояние окна стека для Win/MessageBox: `open=false` запускает анимацию закрытия (data-ending-style),
 * `onClosed` вызывается по её окончании — тогда окно убирается из стека. `nested` — окно поверх другого окна.
 */
export const DialogState = React.createContext<{ open: boolean; nested: boolean; onClosed: () => void }>({ open: true, nested: false, onClosed() {} });

/**
 * Открывает модальную форму. Аналог `form.ShowDialog()`: промис разрешается при закрытии,
 * после анимации исчезновения (как ShowDialog возвращает управление, когда окно уже скрыто).
 */
export function openDialog<T>(render: (close: (value: T | null) => void) => React.ReactNode): Promise<T | null> {
  return new Promise<T | null>((resolve) => {
    const id = ++seq;
    let done = false;
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      entries = entries.filter((e) => e.id !== id);
      emit();
      resolve(result);
    };
    let result: T | null = null;
    const close = (value: T | null) => {
      if (done || finished) return;
      done = true;
      result = value;
      entries = entries.map((e) => (e.id === id ? { ...e, closing: true } : e));
      emit();
      timer = setTimeout(finish, EXIT_FALLBACK_MS);
    };
    const cancel = () => { result = null; finish(); };
    entries = [...entries, { id, node: render(close), closing: false, finish, cancel }];
    emit();
  });
}

export function closeAllDialogs() {
  for (const entry of entries.slice().reverse()) entry.cancel();
}

let busy = 0;
const busyListeners = new Set<() => void>();
export const progress = {
  show() { busy++; busyListeners.forEach((l) => l()); },
  hide() { busy = Math.max(0, busy - 1); busyListeners.forEach((l) => l()); },
};

export const dialogStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  snapshot: () => entries,
};
export const progressStore = {
  subscribe(listener: () => void) { busyListeners.add(listener); return () => { busyListeners.delete(listener); }; },
  snapshot: () => busy,
};
