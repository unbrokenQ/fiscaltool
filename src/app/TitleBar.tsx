import * as React from "react";
import { Minus, Monitor, Moon, Square, Sun, X } from "lucide-react";
import { win } from "@/lib/native";
import { THEME_LABEL, theme } from "@/lib/theme";

const btn = "grid h-8 w-11 place-items-center text-[var(--ui-muted-foreground)]";

/** Заголовок окна (FormBorderStyle.FixedSingle, MaximizeBox = false) + переключатель темы. */
export function TitleBar({ title }: { title: string }) {
  const t = React.useSyncExternalStore(theme.subscribe, theme.get);
  const Icon = t === "light" ? Sun : t === "dark" ? Moon : Monitor;
  return (
    <div data-tauri-drag-region className="flex h-8 shrink-0 select-none items-center justify-between border-b border-[var(--app-border)] bg-[var(--app-bg)] pl-3 text-ui-body text-[var(--ui-foreground)]">
      <span data-tauri-drag-region className="truncate">{title}</span>
      <div className="flex">
        <button type="button" aria-label={`Тема: ${THEME_LABEL[t]}`} title={`Тема: ${THEME_LABEL[t]} (нажмите, чтобы сменить)`}
          onClick={() => theme.cycle()} className={`${btn} w-9 hover:bg-[var(--app-hover)] hover:text-[var(--ui-foreground)]`}>
          <Icon size={14} />
        </button>
        <button type="button" aria-label="Свернуть" onClick={() => void win.minimize()}
          className={`${btn} hover:bg-[var(--app-hover)] hover:text-[var(--ui-foreground)]`}><Minus size={14} /></button>
        <button type="button" aria-label="Развернуть" disabled className={`${btn} opacity-40`}><Square size={11} /></button>
        <button type="button" aria-label="Закрыть" onClick={() => void win.close()}
          className={`${btn} hover:bg-[#e81123] hover:text-white`}><X size={15} /></button>
      </div>
    </div>
  );
}
