import * as React from "react";
import { cn } from "@/lib/utils";

type Entry = { id: number; node: React.ReactNode; closing: boolean; finish: () => void };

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
    const finish = () => {
      if (finished) return;
      finished = true;
      entries = entries.filter((e) => e.id !== id);
      emit();
      resolve(result);
    };
    let result: T | null = null;
    const close = (value: T | null) => {
      if (done) return;
      done = true;
      result = value;
      entries = entries.map((e) => (e.id === id ? { ...e, closing: true } : e));
      emit();
      setTimeout(finish, EXIT_FALLBACK_MS);
    };
    entries = [...entries, { id, node: render(close), closing: false, finish }];
    emit();
  });
}

export function closeAllDialogs() {
  entries = [];
  emit();
}

/** Следующее окно стека рендерится внутри текущего, чтобы UI SDK видел его как вложенный диалог. */
const NestedSlot = React.createContext<React.ReactNode>(null);
export const NestedDialogs = () => <>{React.useContext(NestedSlot)}</>;

function Layer({ list, index }: { list: Entry[]; index: number }) {
  if (index >= list.length) return null;
  return (
    <NestedSlot.Provider value={<Layer list={list} index={index + 1} />}>
      <DialogState.Provider key={list[index].id} value={{ open: !list[index].closing, nested: index > 0, onClosed: list[index].finish }}>
        {list[index].node}
      </DialogState.Provider>
    </NestedSlot.Provider>
  );
}

export function DialogHost() {
  const list = React.useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => entries,
  );
  return <Layer list={list} index={0} />;
}

/*
 * Статус запросов (ProgressDialog оригинала) — строка состояния в нижнем углу окна, без перекрытия формы.
 * Во время запроса: спиннер + «Выполнение...» (сразу и не короче MIN_BUSY_MS, чтобы быстрые ответы были заметны).
 * В покое: «Готово». popover="manual" держит строку в top layer — она видна и поверх модальных диалогов.
 */
const MIN_BUSY_MS = 400;
let busy = 0;
const busyListeners = new Set<() => void>();
export const progress = {
  show() { busy++; busyListeners.forEach((l) => l()); },
  hide() { busy = Math.max(0, busy - 1); busyListeners.forEach((l) => l()); },
};

export function ProgressHost({ corner = "right", idleText = "Готово" }: { corner?: "left" | "right"; idleText?: string | null }) {
  const count = React.useSyncExternalStore(
    (l) => { busyListeners.add(l); return () => busyListeners.delete(l); },
    () => busy,
  );
  const [shownBusy, setShownBusy] = React.useState(false);
  const since = React.useRef(0);
  React.useEffect(() => {
    if (count > 0) { if (!shownBusy) { since.current = Date.now(); setShownBusy(true); } return; }
    if (!shownBusy) return;
    const t = setTimeout(() => setShownBusy(false), Math.max(0, MIN_BUSY_MS - (Date.now() - since.current)));
    return () => clearTimeout(t);
  }, [count, shownBusy]);

  const ref = React.useRef<HTMLDivElement>(null);
  const visible = shownBusy || !!idleText;
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible && !el.matches(":popover-open")) el.showPopover();
    if (!visible && el.matches(":popover-open")) el.hidePopover();
  }, [visible]);

  return (
    <div ref={ref} popover="manual" role="status" aria-live="polite"
      className={cn("pointer-events-none fixed inset-auto bottom-1.5 m-0 hidden h-[18px] items-center gap-1.5 overflow-visible border-0 bg-transparent p-0 text-ui-small [&:popover-open]:flex",
        corner === "right" ? "right-3" : "left-3",
        shownBusy ? "text-[var(--ui-foreground)]" : "text-[var(--ui-muted-foreground)]")}>
      {shownBusy
        ? <><span className="size-3 animate-spin rounded-full border-[1.5px] border-[var(--ui-primary)] border-t-transparent" />Выполнение...</>
        : <><span className="size-1.5 rounded-full bg-[var(--ui-muted-foreground)] opacity-60" />{idleText}</>}
    </div>
  );
}
