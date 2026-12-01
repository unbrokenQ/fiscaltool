import * as React from "react";
import { FlowControl } from "./FlowControl";
import { ParentDisabled } from "./FormControls";
import type { FormModel, Spec } from "./form";
import { cn } from "@/lib/utils";

/** Подписи WinForms оканчиваются двоеточием, в сетке «подпись — поле» оно лишнее. */
export const fieldLabel = (text: string) => text.replace(/:\s*$/, "");

/** Контрол с координатами относительно формы и контейнером-родителем (для Enabled = false у панели). */
type Placed = { s: Spec; x: number; y: number; parent?: string };

/** Панели без собственного содержимого раскрываются: их дочерние контролы встают в общие строки. */
function flatten(f: FormModel, specs: Spec[], dx = 0, dy = 0, parent?: string): { items: Placed[]; hosts: Spec[] } {
  const items: Placed[] = [];
  const hosts: Spec[] = [];
  for (const s of specs) {
    if (s.type === "Panel" || s.type === "GroupBox") {
      if (!s.children?.length) { hosts.push(s); continue; }
      const inner = flatten(f, s.children ?? [], dx + s.x, dy + s.y, s.name);
      items.push(...inner.items); hosts.push(...inner.hosts);
      continue;
    }
    items.push({ s, x: dx + s.x, y: dy + s.y, parent });
  }
  return { items, hosts };
}

/** Строки разметки: контролы, чьи центры по вертикали почти совпадают, стоят в одной строке. */
function rows(items: Placed[]): Placed[][] {
  const out: { center: number; items: Placed[] }[] = [];
  for (const p of [...items].sort((a, b) => a.y + a.s.h / 2 - (b.y + b.s.h / 2) || a.x - b.x)) {
    const center = p.y + Math.min(p.s.h, 23) / 2;
    const row = p.s.h > 60 ? undefined : out.find((r) => Math.abs(r.center - center) < 10);
    if (row) row.items.push(p); else out.push({ center, items: [p] });
  }
  return out.map((r) => r.items.sort((a, b) => a.x - b.x));
}

const isFill = (s: Spec) => s.type === "DataGridView" || (s.h > 60 && (s.type === "TextBox" || s.type === "ListBox"));
const fits = (s: Spec) => s.type === "Button" || s.type === "CheckBox" || s.type === "RadioButton";
function fieldClass(s: Spec) {
  if (s.type === "NumericUpDown") return "w-36 shrink-0";
  if (s.type === "DateTimePicker") return "w-28 shrink-0";
  if (fits(s)) return "shrink-0";
  if (s.w < 140) return "w-36 shrink-0";
  return "min-w-0 flex-1";
}

function Cell({ f, p, className }: { f: FormModel; p: Placed; className?: string }) {
  const s = p.s;
  const el = <FlowControl form={f} name={s.name} fit={fits(s)} className={className ?? fieldClass(s)}
    size={s.type === "CheckBox" || s.type === "RadioButton" ? "row" : isFill(s) ? "fill" : "medium"} />;
  return p.parent && !f.c[p.parent].enabled ? <ParentDisabled.Provider value>{el}</ParentDisabled.Provider> : el;
}

/**
 * Плоская разметка WinForms строками сетки «подпись — поле».
 * Рендерится через `display: contents` и встраивается в сетку родителя `grid-cols-[auto_minmax(0,1fr)]`.
 * Строка из одних кнопок становится панелью действий, таблица — строкой во всю ширину,
 * панель с вложенным UserControl — отдельным блоком под чертой.
 */
export function FlowFields({ f, controls, standalone, className }: {
  f: FormModel;
  controls?: Spec[];
  /** Своя сетка вместо `display: contents`; таблицы и многострочные поля забирают свободную высоту. */
  standalone?: boolean;
  className?: string;
}) {
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  const { items, hosts } = flatten(f, controls ?? f.spec.controls);
  // Над таблицей — её кнопки: панель действий стоит перед данными, как в дашбордах.
  const all = rows(items).reduce<Placed[][]>((out, row) => {
    const isToolbar = row.every((p) => p.s.type === "Button");
    const fillAt = out.findIndex((r) => r.some((p) => isFill(p.s)));
    if (standalone && isToolbar && fillAt >= 0) out.splice(fillAt, 0, row); else out.push(row);
    return out;
  }, []);
  const labelled = all.filter((r) => r.some((p) => p.s.type === "Label") && r.some((p) => p.s.type !== "Label"));
  const fieldX = Math.min(...labelled.flatMap((r) => r.filter((p) => p.s.type !== "Label").map((p) => p.x)));
  let prev: Placed[] | undefined;
  const tracks: string[] = [];
  const body = all.map((row) => {
      const visible = row.filter((p) => f.c[p.s.name].visible);
      const above = prev; prev = visible.length ? visible : prev;
      if (!visible.length) return null;
      tracks.push(visible.some((p) => isFill(p.s)) ? "minmax(12rem, 1fr)" : "auto");
      const key = visible[0].s.name;
      const labels = visible.filter((p) => p.s.type === "Label");
      const fields = visible.filter((p) => p.s.type !== "Label");
      if (fields.some((p) => isFill(p.s))) {
        return <div key={key} className="col-span-2 flex h-full min-h-48 min-w-0 flex-col gap-2 self-stretch [contain:inline-size]">
          {labels.map((p) => <span key={p.s.name} className="text-ui-body text-(--ui-muted-foreground)">{fieldLabel(f.c[p.s.name].text)}</span>)}
          {fields.map((p) => <Cell key={p.s.name} f={f} p={p} className="min-h-0 flex-1" />)}
        </div>;
      }
      if (!fields.length) {
        return <span key={key} className="col-span-2 text-ui-body text-(--ui-muted-foreground)">
          {fieldLabel(labels.map((p) => f.c[p.s.name].text).join(" "))}</span>;
      }
      const cells = fields.map((p) => <Cell key={p.s.name} f={f} p={p} />);
      if (!labels.length) {
        const underField = labelled.length > 0 && fields[0].x >= fieldX - 12;
        return <div key={key} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2",
          fields.every((p) => p.s.type === "Button") && "gap-x-2",
          underField ? "col-start-2" : "col-span-2")}>{cells}</div>;
      }
      // Подпись правее флажка над ней — зависимое поле («Время закрытия» под «Автозакрытие смены»).
      const dependent = above?.length === 1 && above[0].s.type === "CheckBox" && labels[0].x > above[0].x + 10;
      return <React.Fragment key={key}>
        <span className={cn("text-ui-body text-(--ui-muted-foreground)", dependent && "ps-6")}>
          {fieldLabel(labels.map((p) => f.c[p.s.name].text).join(" "))}</span>
        <div className="flex min-w-0 max-w-md items-center gap-2">{cells}</div>
      </React.Fragment>;
    });
  const hosted = hosts.map((s) => {
      const content = f.c[s.name].content;
      if (!f.c[s.name].visible || !content) return null;
      return <React.Fragment key={s.name}>
        <div role="separator" className="col-span-2 my-1 border-t border-(--ui-border)" />
        {content}
      </React.Fragment>;
    });
  if (!standalone) return <div className="contents" data-ctl={f.id}>{body}{hosted}</div>;
  const fill = tracks.includes("minmax(12rem, 1fr)");
  return <div data-ctl={f.id} style={fill ? { gridTemplateRows: tracks.join(" ") } : undefined}
    className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3", fill ? "min-h-full" : "content-start", className)}>
    {body}{hosted}
  </div>;
}
