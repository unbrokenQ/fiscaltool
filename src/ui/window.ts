import { createElement } from "react";
import { devlog } from "@/lib/devlog";
import { openDialog } from "./hostStore";
import { MessageBox, type Icon, type Answer } from "./WindowViews";

export { Win } from "./WindowViews";

/** MessageBox.Show(owner, text, caption, buttons, icon). */
export function messageBox(text: string, caption: string, buttons: "ok" | "yesno", icon: Icon): Promise<Answer> {
  devlog.message(caption, text, icon);
  return openDialog<Answer>((close) => createElement(MessageBox, { text, caption, buttons, icon, onClose: close }))
    .then((answer) => answer ?? (buttons === "ok" ? "ok" : "no"));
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
