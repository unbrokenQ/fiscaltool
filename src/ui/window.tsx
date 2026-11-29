import * as React from "react";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@ui-sdk/react/alert-dialog";
import { CircleAlert, CircleHelp, CircleX, Info, X } from "lucide-react";
import { NestedDialogs, openDialog } from "./host";
import { devlog } from "@/lib/devlog";

const titleBar = "flex h-8 shrink-0 items-center justify-between border-b border-[var(--app-border)] bg-[var(--app-bg)] pl-3 text-[12px]";
const closeBtn = "grid h-8 w-10 place-items-center text-[var(--ui-muted-foreground)] hover:bg-[#e81123] hover:text-white";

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
  return (
    <Dialog open closeOnOutsidePress={false} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogBackdrop className="fixed inset-0 bg-[var(--ui-overlay)]" />
      <DialogContent
        className="m-auto overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-panel)] p-0 shadow-2xl"
        style={{ width }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !onAccept) return;
          const t = e.target as HTMLElement;
          if (t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.closest("[role=listbox],[role=combobox]")) return;
          e.preventDefault();
          onAccept();
        }}
      >
        <div className={titleBar}>
          <DialogTitle className="m-0 truncate text-[12px] font-normal">{title}</DialogTitle>
          <button type="button" aria-label="Закрыть" className={closeBtn} onClick={onClose}><X className="size-4" /></button>
        </div>
        <div className="relative" style={{ width, height }}>{children}</div>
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

/** MessageBox.Show(owner, text, caption, buttons, icon). */
export function messageBox(text: string, caption: string, buttons: "ok" | "yesno", icon: Icon): Promise<Answer> {
  devlog.message(caption, text, icon);
  return openDialog<Answer>((close) => (
    <AlertDialog open onOpenChange={(open, d) => { if (!open) close((d.returnValue as Answer) || (buttons === "ok" ? "ok" : "no")); }}>
      <AlertDialogBackdrop className="fixed inset-0 bg-[var(--ui-overlay)]" />
      <AlertDialogContent className="m-auto w-[420px] overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-panel)] p-0 shadow-2xl">
        <div className={titleBar}><AlertDialogTitle className="m-0 text-[12px] font-normal">{caption}</AlertDialogTitle></div>
        <div className="flex gap-3 px-4 py-4">
          {icons[icon]}
          <AlertDialogDescription className="m-0 self-center whitespace-pre-wrap text-[12.5px] select-text">{text}</AlertDialogDescription>
        </div>
        <div className="flex justify-end gap-2 border-t border-[var(--app-border)] bg-[var(--app-bg)] px-3 py-2">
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
    </AlertDialog>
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
