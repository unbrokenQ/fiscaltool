import * as React from "react";
import { cn } from "@/lib/utils";
import { DialogState, dialogStore, progressStore } from "./hostStore";

/** Следующее окно стека рендерится внутри текущего, чтобы UI SDK видел его как вложенный диалог. */
const NestedSlot = React.createContext<React.ReactNode>(null);
export const NestedDialogs = () => <>{React.useContext(NestedSlot)}</>;

function Layer({ list, index }: { list: ReturnType<typeof dialogStore.snapshot>; index: number }) {
  const entry = list[index];
  const next = React.useMemo(() => index + 1 < list.length ? <Layer list={list} index={index + 1} /> : null, [list, index]);
  const state = React.useMemo(() => ({ open: !entry.closing, nested: index > 0, onClosed: entry.finish }), [entry, index]);
  return (
    <NestedSlot.Provider value={next}>
      <DialogState.Provider key={entry.id} value={state}>
        {entry.node}
      </DialogState.Provider>
    </NestedSlot.Provider>
  );
}

export function DialogHost() {
  const list = React.useSyncExternalStore(dialogStore.subscribe, dialogStore.snapshot);
  return list.length ? <Layer list={list} index={0} /> : null;
}

/*
 * Статус запросов (ProgressDialog оригинала) — строка состояния в нижнем углу окна, без перекрытия формы.
 * Во время запроса: спиннер + «Выполнение...» (сразу и не короче MIN_BUSY_MS, чтобы быстрые ответы были заметны).
 * В покое: «Готово». popover="manual" держит строку в top layer — она видна и поверх модальных диалогов.
 */
const MIN_BUSY_MS = 400;
export function ProgressHost({ corner = "right", idleText = "Готово" }: { corner?: "left" | "right"; idleText?: string | null }) {
  const count = React.useSyncExternalStore(progressStore.subscribe, progressStore.snapshot);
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
