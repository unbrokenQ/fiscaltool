import * as React from "react";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@ui-sdk/react/alert-dialog";
import { CircleAlert, CircleHelp, CircleX, Info, X } from "lucide-react";
import { DialogState, NestedDialogs, openDialog } from "./host";
import { devlog } from "@/lib/devlog";

const dialogShell = "m-auto overflow-hidden rounded-lg border border-(--app-border) bg-(--app-panel) p-0 text-(--ui-foreground) shadow-(--ui-shadow) transition-[opacity,scale] duration-[var(--app-motion-normal,140ms)] ease-[var(--app-motion-ease,ease-out)] data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none";
const dialogHeader = "flex h-8 shrink-0 items-center justify-between gap-2 border-b border-(--app-border) bg-(--ui-muted) pl-3";
const dialogTitle = "m-0 min-w-0 truncate text-ui-title font-semibold";
const dialogBody = "relative bg-(--app-panel)";
const dialogActions = "flex justify-end gap-2 border-t border-(--app-border) bg-(--ui-muted) px-3 py-2";
const closeBtn = "grid h-8 w-10 shrink-0 place-items-center text-(--ui-muted-foreground) hover:bg-(--app-hover) hover:text-(--ui-foreground) active:bg-(--app-btn-active)";

/** Затемняет только нижнее окно стека: MessageBox поверх диалога не добавляет второй слой. */
const backdropCls = "fixed inset-0 transition-opacity duration-[var(--app-motion-normal,140ms)] ease-[var(--app-motion-ease,ease-out)] data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none";
const backdrop = (nested: boolean) => `${backdropCls} ${nested ? "bg-transparent" : "bg-(--ui-overlay)"}`;

/** Модальная форма WinForms: заголовок, клиентская область width×height, AcceptButton (Enter) и CancelButton (Esc / ✕). */
export function Win(props: {
  title: string;
  width: number;
  height: number;
  onClose: () => void;
  onAccept?: () => void;
  children: React.ReactNode;
}) {
  const { title, width, height, onClose, onAccept, children } = props;
  const state = React.useContext(DialogState);
  return (
    <Dialog open={state.open} closeOnOutsidePress={false}
      onOpenChange={(open) => { if (!open) onClose(); }}
      onOpenChangeComplete={(open) => { if (!open) state.onClosed(); }}>
      <DialogBackdrop className={backdrop(state.nested)} />
      <DialogContent
        className={dialogShell}
        style={{ width }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !onAccept) return;
          const t = e.target as HTMLElement;
          if (t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.closest("[role=listbox],[role=combobox]")) return;
          e.preventDefault();
          onAccept();
        }}
      >
        <div className={dialogHeader}>
          <DialogTitle className={dialogTitle}>{title}</DialogTitle>
          <button type="button" aria-label="Закрыть" className={closeBtn} onClick={onClose}><X aria-hidden="true" className="size-4" /></button>
        </div>
        <div className={dialogBody} style={{ width, height }}>{children}</div>
        <NestedDialogs />
      </DialogContent>
    </Dialog>
  );
}

type Icon = "error" | "info" | "warning" | "question";
type Answer = "ok" | "yes" | "no";
const icons: Record<Icon, React.ReactNode> = {
  error: <CircleX className="size-8 shrink-0 text-[var(--app-danger)]" />,
  info: <Info className="size-8 shrink-0 text-[var(--ui-primary)]" />,
  warning: <CircleAlert className="size-8 shrink-0 text-[var(--app-attention)]" />,
  question: <CircleHelp className="size-8 shrink-0 text-[var(--ui-primary)]" />,
};

function MessageBoxFrame({ onClose, children }: { onClose: (answer: Answer | undefined) => void; children: React.ReactNode }) {
  const state = React.useContext(DialogState);
  return (
    <AlertDialog open={state.open}
      onOpenChange={(open, d) => { if (!open) onClose(d.returnValue as Answer | undefined); }}
      onOpenChangeComplete={(open) => { if (!open) state.onClosed(); }}>
      <AlertDialogBackdrop className={backdrop(state.nested)} />
      {children}
    </AlertDialog>
  );
}

/** MessageBox.Show(owner, text, caption, buttons, icon). */
export function messageBox(text: string, caption: string, buttons: "ok" | "yesno", icon: Icon): Promise<Answer> {
  devlog.message(caption, text, icon);
  return openDialog<Answer>((close) => (
    <MessageBoxFrame onClose={(a) => close(a || (buttons === "ok" ? "ok" : "no"))}>
      <AlertDialogContent className={`${dialogShell} w-[420px]`}>
        <div className={`${dialogHeader} pr-3`}><AlertDialogTitle className={dialogTitle}>{caption}</AlertDialogTitle></div>
        <div className={`${dialogBody} flex gap-3 p-4`}>
          {icons[icon]}
          <AlertDialogDescription className="m-0 self-center whitespace-pre-wrap text-ui-body select-text">{text}</AlertDialogDescription>
        </div>
        <div className={dialogActions}>
          {buttons === "ok" ? (
            <AlertDialogClose data-variant="solid" value="ok" className="w-[75px]">ОК</AlertDialogClose>
          ) : (
            <>
              <AlertDialogClose data-variant="solid" value="yes" className="w-[75px]">Да</AlertDialogClose>
              <AlertDialogClose value="no" className="w-[75px]">Нет</AlertDialogClose>
            </>
          )}
        </div>
        <NestedDialogs />
      </AlertDialogContent>
    </MessageBoxFrame>
  )).then((a) => a ?? (buttons === "ok" ? "ok" : "no"));
}

const walkError = (e: unknown): string => {
  let cur: any = e;
  while (cur && cur.cause) cur = cur.cause;
  return cur instanceof Error ? cur.message : String(cur ?? "");
};

/** MainForm.ShowError: сообщение без хвостовых «.!» и пробелов + точка. */
export async function showError(e: unknown): Promise<void> {
  const text = walkError(e).replace(/^[.! ]+|[.! ]+$/g, "") + ".";
  await messageBox(text, "Ошибка", "ok", "error");
}
export async function showInfo(message: string): Promise<void> {
  await messageBox(message, "Сообщение", "ok", "info");
}
export async function askYesNo(text: string, caption = "Внимание", icon: Icon = "warning"): Promise<boolean> {
  return (await messageBox(text, caption, "yesno", icon)) === "yes";
}
