import * as React from "react";
import { Btn, Check, ContextMenuArea, DateBox, DropDown, EditCombo, Grid, GroupBox, Lbl, ListBoxCtl, Num, Panel, RadioOpt, TextBox, TimeBox } from "./kit";
import { at } from "./box";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { cn } from "@/lib/utils";
import { display, type Ctl, type FormModel, type Spec } from "./formModel";
import { JsonView } from "./JsonView";
import generatedTabOrder from "@/gen/tabOrder.json";

const tabOrder: Record<string, Record<string, number>> = generatedTabOrder;

/* ---------------------------------------- рендер ---------------------------------------- */

function fontStyle(s: Spec): React.CSSProperties | undefined {
  if (!s.font) return undefined;
  return { fontSize: Math.round(s.font.size * 4 / 3), fontWeight: s.font.bold ? 700 : undefined };
}

function CheckedList({ f, c, dis }: { f: FormModel; c: Ctl; dis: boolean }) {
  const s = c.spec;
  const occurrences = new Map<string, number>();
  const items = c.items.map((item) => {
    const label = display(item);
    const occurrence = occurrences.get(label) ?? 0;
    occurrences.set(label, occurrence + 1);
    return { label, key: JSON.stringify([label, occurrence]) };
  });
  return (
    <div data-ctl={`${f.id}:${s.name}`} style={at(s)} role="group" aria-label={s.name}
      className={cn("overflow-y-auto rounded-[5px] border border-[var(--ui-input)] bg-[var(--ui-background)] p-1 text-ui-body", dis && "opacity-60")}>
      {items.map((item, i) => (
        <label key={item.key} onMouseDown={() => c.selectedIndex = i}
          className={cn("flex h-[20px] items-center gap-1.5 rounded-[4px] px-1", c.selectedIndex === i && "bg-[var(--ui-muted)]")}>
          <Checkbox checked={c.getItemChecked(i)} disabled={dis} onCheckedChange={(v) => c.setItemChecked(i, v === true)}><CheckboxIndicator /></Checkbox>
          <span className="truncate">{item.label}</span>
        </label>
      ))}
    </div>
  );
}

function ErrorMark({ s, top, text }: { s: Spec; top: number; text: string }) {
  return <span role="img" aria-label={text} title={text} style={{ position: "absolute", left: s.x + s.w + 3, top: top + Math.max(0, (Math.min(s.h, 23) - 14) / 2) }}
    className="grid size-[14px] place-items-center rounded-full bg-[var(--app-danger)] text-[10px] font-bold leading-none text-white">!</span>;
}

function FlowErrorMark({ text }: { text: string }) {
  return <span role="img" aria-label={text} title={text}
    className="absolute -end-[18px] top-1/2 grid size-[14px] -translate-y-1/2 place-items-center rounded-full bg-(--app-danger) text-[10px] font-bold leading-none text-white">!</span>;
}

/** Enabled = false у контейнера (GroupBox/Panel) делает недоступными все дочерние элементы, как в WinForms. */
export const ParentDisabled = React.createContext(false);

export function Control(props: { f: FormModel; s: Spec; noMenu?: boolean; zeroTop?: boolean; layout?: ControlBox }): React.ReactNode {
  const c = props.f.c[props.s.name];
  const parentDis = React.useContext(ParentDisabled);
  if (!c.visible) return null;
  const box = props.layout ?? { x: props.s.x, y: props.zeroTop ? 0 : c.top, w: props.s.w, h: c.height };
  const el = <ControlInner {...props} box={box} disabled={!c.enabled || parentDis} parentDis={parentDis} />;
  if (!c.error) return el;
  if (box.flow) return <>{el}<FlowErrorMark text={c.error} /></>;
  return <>{el}<ErrorMark s={props.s} top={c.top} text={c.error} /></>;
}

function FormTextBox({ f, s, box, disabled }: {
  f: FormModel;
  s: Spec;
  box: ControlBox;
  disabled: boolean;
}) {
  const c = f.c[s.name];
  const fill = s.dock === 5;
  const caret = (e: React.SyntheticEvent<HTMLElement>) => {
    const t = e.target as HTMLTextAreaElement;
    if (typeof t.selectionStart !== "number") return;
    const before = t.value.slice(0, t.selectionStart);
    const line = before.split("\n").length;
    const col = t.selectionStart - (before.lastIndexOf("\n") + 1) + 1;
    f.fire(s.name, "CaretMoved", line, col);
  };
  const inputEvents = {
    onKeyUp: caret,
    onMouseUp: caret,
    onInput: caret,
  };
  return <span data-ctl={`${f.id}:${s.name}`} className="contents">
    <TextBox {...(fill ? { x: 0, y: 0, w: undefined, h: undefined } : box)} className={fill ? "!inset-0 !h-full !w-full" : undefined}
      value={c.text} onChange={(v) => c.text = v} label={s.name} onBlur={() => f.fire(s.name, "Leave")}
      multiline={s.multiline} readOnly={c.readOnly} disabled={disabled} password={!!s.passwordChar} maxLength={s.maxLength || undefined}
      mono={s.multiline && c.readOnly} inputEvents={inputEvents} /></span>;
}

/** Тон кнопки в экранах на flex/grid: главное действие, опасное действие или строка списка. */
export type ButtonTone = "primary" | "danger" | "row";
export type ControlBox = { x: number; y: number; w?: number | string; h: number | string; flow?: boolean; tone?: ButtonTone };

function FormButton({ f, s, box, dis, noMenu }: {
  f: FormModel;
  s: Spec;
  box: ControlBox;
  dis: boolean;
  noMenu?: boolean;
}) {
  const c = f.c[s.name];
  if (!noMenu && f.menus[s.name]) {
    const { menus } = f;
    return <ContextMenuArea {...box} items={menus[s.name]}>
      <Control f={f} s={s} noMenu layout={{ ...box, x: 0, y: 0 }} /></ContextMenuArea>;
  }
  return <span data-ctl={`${f.id}:${s.name}`} style={fontStyle(s)} className="contents">
    <Btn {...box} disabled={dis} solid={s.name === f.spec.accept || box.tone === "primary"} bold={s.font?.bold}
      className={cn(s.font && "", box.flow && "px-3", box.tone === "danger" && "btn-danger", box.tone === "row" && "btn-row")}
      onMouseDown={(e) => f.fire(s.name, "MouseDown", e)} onMouseLeave={(e) => f.fire(s.name, "MouseLeave", e)}
      onClick={() => f.fire(s.name, "Click")}>
      <span style={fontStyle(s)}>{c.text}</span>
    </Btn></span>;
}

function FormCombo({ f, s, box, dis }: {
  f: FormModel;
  s: Spec;
  box: ControlBox;
  dis: boolean;
}) {
  const c = f.c[s.name];
  if (s.dropDownStyle === 2)
    return <DropDown {...box} label={s.name} disabled={dis}
      items={c.items.map((it, i) => ({ value: String(i), label: display(it) }))}
      value={c.selectedIndex >= 0 ? String(c.selectedIndex) : null}
      onChange={(v) => { f.fire(s.name, "DropDown"); c.selectedIndex = Number(v); }} />;
  return <EditCombo {...box} label={s.name} disabled={dis} items={c.items.map(display)} value={c.text} onChange={(v) => c.text = v} onOpen={() => f.fire(s.name, "DropDown")} />;
}

function ControlInner({ f, s, noMenu, box, disabled: dis, parentDis }: {
  f: FormModel; s: Spec; noMenu?: boolean; box: ControlBox; disabled: boolean; parentDis: boolean;
}): React.ReactNode {
  const c = f.c[s.name];
  switch (s.type) {
    case "Button":
      return <FormButton f={f} s={s} box={box} dis={dis} noMenu={noMenu} />;
    case "TextBox":
      return <FormTextBox f={f} s={s} box={box} disabled={dis} />;
    case "ComboBox":
      return <FormCombo f={f} s={s} box={box} dis={dis} />;
    case "CheckBox":
      return <Check {...box} w={undefined} disabled={dis} label={c.text} checked={c.checked} onChange={(v) => c.checked = v} />;
    case "RadioButton":
      return <RadioOpt {...box} w={undefined} disabled={dis} label={c.text} checked={c.checked} onChange={() => c.checked = true} />;
    case "NumericUpDown":
      return <Num {...box} label={s.name} disabled={dis} value={c.value} min={c.min} max={c.max} step={c.increment} decimals={c.decimals}
        onChange={(v) => { c.value = Math.min(c.max, Math.max(c.min, v)); }} />;
    case "DateTimePicker":
      return s.customFormat === "HH:mm"
        ? <TimeBox {...box} label={s.name} disabled={dis} value={c.date} onChange={(v) => c.date = v} />
        : <DateBox {...box} label={s.name} disabled={dis} value={c.date} onChange={(v) => c.date = v} />;
    case "ListBox":
    case "CheckedListBox":
    case "DataGridView":
      return <CollectionControl f={f} s={s} box={box} dis={dis} />;
    default:
      return <DisplayControl f={f} s={s} box={box} disabled={dis} disableChildren={dis && !parentDis} />;
  }
}

function CollectionControl({ f, s, box, dis }: { f: FormModel; s: Spec; box: ControlBox; dis: boolean }) {
  const c = f.c[s.name];
  switch (s.type) {
    case "ListBox":
      return <ListBoxCtl {...box} label={s.name} items={c.items.map((it, i) => ({ value: String(i), label: display(it) }))}
        value={c.selectedIndex >= 0 ? String(c.selectedIndex) : null} onChange={(v) => c.selectedIndex = Number(v)} />;
    case "CheckedListBox":
      return <CheckedList f={f} c={c} dis={dis} />;
    case "DataGridView":
      return <Grid {...box} label={s.name} columns={(s.columns ?? []).map((col) => ({ header: col.header }))}
        rows={c.rows.map((r, i) => ({ key: String(i), cells: r.cells }))} selected={c.selectedIndex}
        onSelect={(i) => c.selectRow(i)} onDoubleClick={(i) => f.fire(s.name, "CellDoubleClick", i)} />;
    default:
      return null;
  }
}

function DisplayControl({ f, s, box, disabled, disableChildren }: {
  f: FormModel;
  s: Spec;
  box: ControlBox;
  disabled: boolean;
  disableChildren: boolean;
}) {
  const c = f.c[s.name];
  switch (s.type) {
    case "Label":
      return <Lbl {...box} w={undefined} className={cn(s.borderStyle && "rounded border border-[var(--app-border)] px-1", disabled && "opacity-50")}>
        <span style={c.style ?? fontStyle(s)} className="whitespace-pre-wrap">{c.text}</span></Lbl>;
    case "JsonView":
      return <JsonView text={c.text} style={at(box)} controlId={`${f.id}:${s.name}`} />;
    case "GroupBox":
    case "Panel":
      return <ContainerControl f={f} s={s} box={box} disableChildren={disableChildren} />;
    case "PictureBox":
      return <div style={at(box)} className="grid place-items-center overflow-hidden rounded border border-[var(--app-border)] bg-white">
        {c.image && <img src={c.image} alt="" className="max-h-full max-w-full [image-rendering:pixelated]" />}</div>;
    case "ProgressBar":
      return <div style={at(box)} className="overflow-hidden rounded border border-[var(--app-border)] bg-[var(--ui-muted)]" role="progressbar" aria-valuenow={c.value}>
        <div className="h-full bg-[var(--ui-primary)] transition-[width]" style={{ width: `${(c.value / (c.max || 100)) * 100}%` }} /></div>;
    case "StatusStrip":
      return <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: s.h }}
        className="flex items-center border-t border-[var(--app-border)] bg-[var(--app-bg)] px-2 text-ui-body">{c.text}</div>;
    default:
      return null;
  }
}

function ContainerControl({ f, s, box, disableChildren }: {
  f: FormModel; s: Spec; box: ControlBox; disableChildren: boolean;
}) {
  const c = f.c[s.name];
  const wrap = (content: React.ReactNode) => disableChildren ? <ParentDisabled.Provider value>{content}</ParentDisabled.Provider> : content;
  const children = s.children && wrap(<FormBody f={f} controls={s.children} />);
  if (s.type === "GroupBox") return <GroupBox {...box} title={c.text}>{children}</GroupBox>;
  const fill = s.dock === 5;
  return <Panel {...(fill ? { x: 0, y: 0 } : box)} className={fill ? "!inset-0 !h-auto !w-auto" : undefined} border={!!s.borderStyle}>
    {children}{wrap(c.content)}
  </Panel>;
}

/** Рендер содержимого формы/контейнера по разметке. */
export function FormBody({ f, controls }: { f: FormModel; controls?: Spec[] }) {
  const order = tabOrder[f.spec.name];
  const layout = controls ?? f.spec.controls;
  const ordered = order ? [...layout].sort((left, right) =>
    (order[left.name] ?? Infinity) - (order[right.name] ?? Infinity)
  ) : layout;
  return <div className="contents">{ordered.map((s) => <Control key={s.name} f={f} s={s} />)}</div>;
}

/** UserControl в Panel: относительный контейнер размером с разметку. */
export function UserControlBody({ f }: { f: FormModel }) {
  return <div className="absolute inset-0"><FormBody f={f} /></div>;
}
