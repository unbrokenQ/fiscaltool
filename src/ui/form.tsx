import * as React from "react";
import { Btn, Check, ContextMenuArea, DateBox, DropDown, EditCombo, Grid, GroupBox, Lbl, ListBoxCtl, Num, Panel, RadioOpt, TextBox, TimeBox, at } from "./kit";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { cn } from "@/lib/utils";
import { devlog } from "@/lib/devlog";
import { JsonView } from "./JsonView";

/* ------------------------------------------------------------------------------------------------
 * Модель формы WinForms. Разметка (src/gen/*.json) извлечена из InitializeComponent() оригинала,
 * логика форм пишется как в C#: f.c.txtStatus.text = "...", f.c.cmbFmNumber.selectedIndex = 0.
 * Программная смена значения поднимает те же события, что и WinForms (SelectedIndexChanged,
 * CheckedChanged, TextChanged, ValueChanged) — порядок вызовов обработчиков совпадает с оригиналом.
 * ---------------------------------------------------------------------------------------------- */

export interface Spec {
  name: string; type: string; x: number; y: number; w: number; h: number;
  text?: string; enabled?: boolean; visible?: boolean; readOnly?: boolean; multiline?: boolean;
  passwordChar?: string; maxLength?: number; dropDownStyle?: number; maximum?: number; minimum?: number;
  decimalPlaces?: number; increment?: number; checked?: boolean; value?: number; customFormat?: string;
  font?: { size: number; bold: boolean }; items?: string[]; columns?: { name: string; header: string }[];
  children?: Spec[]; dock?: number; borderStyle?: number; displayMember?: string;
  /** Подписки из InitializeComponent: событие → имя метода. */
  events?: Record<string, string>;
}
export interface FormSpec { name: string; title: string; width: number; height: number; accept: string | null; cancel: string | null; events?: Record<string, string>; controls: Spec[] }

export type Row = { cells: string[]; tag?: unknown };
type Handler = (...args: any[]) => unknown;
export type Handlers = Record<string, Handler>;

/** Текст элемента списка: строка, KeyValuePair (DisplayMember = "Value") или объект с label/name. */
export function display(item: unknown): string {
  if (item == null) return "";
  if (typeof item === "string" || typeof item === "number") return String(item);
  const o = item as any;
  if (typeof o.label === "string") return o.label;
  if ("Value" in o) return String(o.Value);
  if (typeof o.toString === "function" && o.toString !== Object.prototype.toString) return o.toString();
  return o.name ?? "";
}

export class Ctl {
  readonly spec: Spec;
  private f: FormModel;
  private _text: string;
  private _enabled: boolean;
  private _visible: boolean;
  private _checked: boolean;
  private _value: number;
  private _items: unknown[];
  private _sel = -1;
  private _checkedItems = new Set<number>();
  private _rows: Row[] = [];
  private _date = "";
  private _content: React.ReactNode = null;
  private _image: string | null = null;
  min: number; max: number; decimals: number; increment: number; readOnly: boolean;
  private _top: number;
  private _height: number;
  get height() { return this._height; }
  set height(v: number) { if (this._height !== v) { this._height = v; this.ch(); } }
  get top() { return this._top; }
  set top(v: number) { if (this._top !== v) { this._top = v; this.ch(); } }
  tag: unknown = undefined;
  private _style: React.CSSProperties | undefined;
  /** Control.Font и т.п. */
  get style() { return this._style; }
  set style(v: React.CSSProperties | undefined) { this._style = v; this.ch(); }
  private _error = "";
  /** ErrorProvider.SetError */
  get error() { return this._error; }
  set error(v: string) { if (this._error !== v) { this._error = v; this.ch(); } }

  constructor(f: FormModel, spec: Spec) {
    this.f = f; this.spec = spec;
    this._top = spec.y;
    this._height = spec.h;
    this._text = spec.text ?? "";
    this._enabled = spec.enabled ?? true;
    this._visible = spec.visible ?? true;
    this._checked = spec.checked ?? false;
    this.min = spec.minimum ?? 0; this.max = spec.maximum ?? 100;
    this.decimals = spec.decimalPlaces ?? 0; this.increment = spec.increment ?? 1;
    this._value = spec.value ?? this.min;
    this.readOnly = spec.readOnly ?? false;
    this._items = spec.items ? [...spec.items] : [];
    if (spec.type === "DateTimePicker") {
      const now = new Date();
      this._date = spec.customFormat === "HH:mm"
        ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
        : now.toISOString().slice(0, 10);
    }
  }
  private ch() { this.f.changed(); }
  private raise(event: string, ...args: unknown[]) { return this.f.fire(this.spec.name, event, ...args); }

  get text() {
    if (this.spec.type === "ComboBox" && this.spec.dropDownStyle === 2) return this._sel >= 0 ? display(this._items[this._sel]) : "";
    return this._text;
  }
  set text(v: string) {
    v = v ?? "";
    if (this.spec.type === "ComboBox") {
      const i = this._items.findIndex((x) => display(x) === v);
      if (this.spec.dropDownStyle === 2) { if (i >= 0) this.selectedIndex = i; return; }
      const prev = this._text; this._text = v; this.ch();
      if (i !== this._sel) { this._sel = i; this.raise("SelectedIndexChanged"); }
      if (prev !== v) this.raise("TextChanged");
      return;
    }
    if (this._text === v) return;
    this._text = v; this.ch(); this.raise("TextChanged");
  }
  get enabled() { return this._enabled; }
  set enabled(v: boolean) { if (this._enabled !== v) { this._enabled = v; this.ch(); } }
  get visible() { return this._visible; }
  set visible(v: boolean) { if (this._visible !== v) { this._visible = v; this.ch(); } }
  get checked() { return this._checked; }
  set checked(v: boolean) {
    if (this._checked === v) return;
    this._checked = v; this.ch(); this.raise("CheckedChanged");
    if (v && this.spec.type === "RadioButton") this.f.uncheckSiblings(this);
  }
  /** Для RadioButton: снять отметку без события выбора соседа. */
  _uncheck() { if (this._checked) { this._checked = false; this.ch(); this.raise("CheckedChanged"); } }
  get value() { return this._value; }
  set value(v: number) {
    if (v < this.min || v > this.max) throw new Error(`Значение '${v}' недопустимо для 'Value'. 'Value' должно лежать в диапазоне от 'Minimum' до 'Maximum'.`);
    if (this._value === v) return;
    this._value = v; this.ch(); this.raise("ValueChanged");
  }
  get items(): readonly unknown[] { return this._items; }
  /** Items.Clear() + Items.AddRange(list): выбор сбрасывается. */
  setItems(list: unknown[]) {
    const had = this._sel !== -1;
    this._items = [...list]; this._sel = -1; this._checkedItems.clear();
    if (this.spec.type === "ComboBox" && this.spec.dropDownStyle !== 2) this._text = "";
    this.ch();
    if (had) this.raise("SelectedIndexChanged");
  }
  addItem(item: unknown) { this._items = [...this._items, item]; this.ch(); return this._items.length - 1; }
  removeAt(i: number) {
    this._items = this._items.filter((_, n) => n !== i);
    if (this._sel === i) { this._sel = -1; this.ch(); this.raise("SelectedIndexChanged"); }
    else { if (this._sel > i) this._sel--; this.ch(); }
  }
  setItemAt(i: number, item: unknown) { const a = [...this._items]; a[i] = item; this._items = a; this.ch(); }
  get selectedIndex() { return this._sel; }
  set selectedIndex(i: number) {
    if (i < -1 || i >= this._items.length) throw new Error("InvalidArgument: значение " + i + " недопустимо для SelectedIndex.");
    if (this._sel === i) return;
    this._sel = i;
    if (this.spec.type === "ComboBox" && this.spec.dropDownStyle !== 2) this._text = i >= 0 ? display(this._items[i]) : this._text;
    this.ch(); this.raise("SelectedIndexChanged");
  }
  get selectedItem(): any { return this._sel >= 0 ? this._items[this._sel] : null; }
  set selectedItem(item: unknown) { this.selectedIndex = this._items.indexOf(item); }
  /* CheckedListBox */
  getItemChecked(i: number) { return this._checkedItems.has(i); }
  setItemChecked(i: number, v: boolean) {
    if (this._checkedItems.has(i) === v) return;
    if (v) this._checkedItems.add(i); else this._checkedItems.delete(i);
    this.ch(); this.raise("ItemCheck", i, v);
  }
  get checkedIndices() { return [...this._checkedItems].sort((a, b) => a - b); }
  /* DataGridView */
  get rows(): readonly Row[] { return this._rows; }
  setRows(rows: Row[]) {
    this._rows = rows;
    const prev = this._sel;
    this._sel = rows.length ? 0 : -1;
    this.ch();
    if (prev !== this._sel || rows.length) this.raise("SelectionChanged");
  }
  selectRow(i: number) { if (this._sel !== i) { this._sel = i; this.ch(); this.raise("SelectionChanged"); } }
  get selectedRow(): Row | null { return this._sel >= 0 ? this._rows[this._sel] ?? null : null; }
  /* DateTimePicker: "HH:mm" (CustomFormat) либо "yyyy-mm-dd" */
  get date() { return this._date; }
  set date(v: string) { if (this._date !== v) { this._date = v; this.ch(); this.raise("ValueChanged"); } }
  /* Panel: дочерний UserControl, PictureBox: изображение */
  get content() { return this._content; }
  set content(v: React.ReactNode) { this._content = v; this.ch(); }
  get image() { return this._image; }
  set image(v: string | null) { this._image = v; this.ch(); }
  focus() { requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-ctl="${this.f.id}:${this.spec.name}"] input, [data-ctl="${this.f.id}:${this.spec.name}"] textarea, [data-ctl="${this.f.id}:${this.spec.name}"]`)?.focus()); }
}

let formSeq = 0;
export class FormModel {
  readonly spec: FormSpec;
  readonly id = "f" + ++formSeq;
  readonly c: Record<string, Ctl> = {};
  private parent = new Map<string, string>();
  handlers: Handlers = {};
  /** ContextMenuStrip, привязанные к контролам: имя → пункты. */
  menus: Record<string, { label: string; onSelect: () => void }[]> = {};
  private listeners = new Set<() => void>();
  private version = 0;
  private scheduled = false;
  private _title: string;
  private _height: number;
  get height() { return this._height; }
  set height(v: number) { this._height = v; this.changed(); }

  constructor(spec: FormSpec) {
    this.spec = spec;
    this._title = spec.title;
    this._height = spec.height;
    const walk = (list: Spec[], parent: string) => list.forEach((s) => {
      this.c[s.name] = new Ctl(this, s);
      this.parent.set(s.name, parent);
      if (s.children) walk(s.children, s.name);
    });
    walk(spec.controls, "this");
  }
  get title() { return this._title; }
  set title(v: string) { this._title = v; this.changed(); }
  changed() {
    this.version++;
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => { this.scheduled = false; this.listeners.forEach((l) => l()); });
  }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  snapshot = () => this.version;
  /** Вызов обработчика: явный "ctl.Event" либо метод, подписанный в дизайнере (spec.events). */
  fire(name: string, event: string, ...args: unknown[]) {
    const method = name === "this" ? this.spec.events?.[event] : this.c[name]?.spec.events?.[event];
    const h = this.handlers[`${name}.${event}`] ?? (method ? this.handlers[method] : undefined);
    if (!h) return undefined;
    devlog.event(this.spec.name, name, event, method);
    let r: unknown;
    try { r = h(...args); }
    catch (e) { devlog.handlerError(this.spec.name, name, event, e); throw e; }
    if (r && typeof (r as Promise<unknown>).catch === "function") (r as Promise<unknown>).catch((e) => devlog.handlerError(this.spec.name, name, event, e));
    return r;
  }
  uncheckSiblings(c: Ctl) {
    const p = this.parent.get(c.spec.name);
    for (const [n, par] of this.parent) if (par === p && n !== c.spec.name && this.c[n].spec.type === "RadioButton") this.c[n]._uncheck();
  }
}

export function useForm(spec: FormSpec, setup: (f: FormModel) => Handlers, onLoad?: (f: FormModel) => unknown): FormModel {
  const ref = React.useRef<FormModel | null>(null);
  if (!ref.current) { const f = new FormModel(spec); f.handlers = setup(f); ref.current = f; }
  const f = ref.current;
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  React.useEffect(() => { if (onLoad) Promise.resolve(onLoad(f)).catch((e) => console.error(e)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return f;
}

/* ---------------------------------------- рендер ---------------------------------------- */

function fontStyle(s: Spec): React.CSSProperties | undefined {
  if (!s.font) return undefined;
  return { fontSize: Math.round(s.font.size * 4 / 3), fontWeight: s.font.bold ? 700 : undefined };
}

function CheckedList({ f, c, dis }: { f: FormModel; c: Ctl; dis: boolean }) {
  const s = c.spec;
  return (
    <div data-ctl={`${f.id}:${s.name}`} style={at(s)} role="listbox" aria-label={s.name}
      className={cn("overflow-y-auto rounded-[5px] border border-[var(--ui-input)] bg-[var(--ui-background)] p-1 text-ui-body", dis && "opacity-60")}>
      {c.items.map((it, i) => (
        <label key={i} onMouseDown={() => c.selectedIndex = i}
          className={cn("flex h-[20px] items-center gap-1.5 rounded-[4px] px-1", c.selectedIndex === i && "bg-[var(--ui-muted)]")}>
          <Checkbox checked={c.getItemChecked(i)} disabled={dis} onCheckedChange={(v) => c.setItemChecked(i, v === true)}><CheckboxIndicator /></Checkbox>
          <span className="truncate">{display(it)}</span>
        </label>
      ))}
    </div>
  );
}

function ErrorMark({ s, top, text }: { s: Spec; top: number; text: string }) {
  return <span role="img" aria-label={text} title={text} style={{ position: "absolute", left: s.x + s.w + 3, top: top + Math.max(0, (Math.min(s.h, 23) - 14) / 2) }}
    className="grid size-[14px] place-items-center rounded-full bg-[var(--app-danger)] text-[10px] font-bold leading-none text-white">!</span>;
}

/** Enabled = false у контейнера (GroupBox/Panel) делает недоступными все дочерние элементы, как в WinForms. */
const ParentDisabled = React.createContext(false);

export function Control(props: { f: FormModel; s: Spec; noMenu?: boolean; zeroTop?: boolean }): React.ReactNode {
  const c = props.f.c[props.s.name];
  const parentDis = React.useContext(ParentDisabled);
  const el = ControlInner({ ...props, parentDis });
  if (!c.error || !c.visible) return el;
  return <>{el}<ErrorMark s={props.s} top={c.top} text={c.error} /></>;
}

function ControlInner({ f, s, noMenu, zeroTop, parentDis }: { f: FormModel; s: Spec; noMenu?: boolean; zeroTop?: boolean; parentDis: boolean }): React.ReactNode {
  const c = f.c[s.name];
  if (!c.visible) return null;
  const box = { x: s.x, y: zeroTop ? 0 : c.top, w: s.w, h: c.height };
  const dis = !c.enabled || parentDis;
  const wrap = (n: React.ReactNode) => dis && !parentDis ? <ParentDisabled.Provider value>{n}</ParentDisabled.Provider> : n;
  switch (s.type) {
    case "Label":
      return <Lbl {...box} w={undefined} className={cn(s.borderStyle && "rounded border border-[var(--app-border)] px-1", dis && "opacity-50")}>
        <span style={c.style ?? fontStyle(s)} className="whitespace-pre-wrap">{c.text}</span></Lbl>;
    case "Button":
      if (!noMenu && f.menus[s.name]) {
        const { menus } = f;
        return <ContextMenuArea x={s.x} y={c.top} w={s.w} h={s.h} items={menus[s.name]}>
          <Control f={f} s={{ ...s, x: 0 }} noMenu zeroTop /></ContextMenuArea>;
      }
      return <span data-ctl={`${f.id}:${s.name}`} style={fontStyle(s)} className="contents">
        <Btn {...box} disabled={dis} bold={s.font?.bold} className={s.font ? "" : undefined}
          onMouseDown={(e) => f.fire(s.name, "MouseDown", e)} onMouseLeave={(e) => f.fire(s.name, "MouseLeave", e)}
          onClick={() => f.fire(s.name, "Click")}>
          <span style={fontStyle(s)}>{c.text}</span>
        </Btn></span>;
    case "JsonView":
      return <JsonView text={c.text} style={at(box)} controlId={`${f.id}:${s.name}`} />;
    case "TextBox": {
      const fill = s.dock === 5;
      const caret = (e: React.SyntheticEvent<HTMLElement>) => {
        const t = e.target as HTMLTextAreaElement;
        if (typeof t.selectionStart !== "number") return;
        const before = t.value.slice(0, t.selectionStart);
        const line = before.split("\n").length;
        const col = t.selectionStart - (before.lastIndexOf("\n") + 1) + 1;
        f.fire(s.name, "CaretMoved", line, col);
      };
      const acceptsTab = !!s.events?.PreviewKeyDown;
      return <span data-ctl={`${f.id}:${s.name}`} className="contents"
        onKeyUp={caret} onMouseUp={caret} onInput={caret}
        onKeyDown={acceptsTab ? (e) => {
          if (e.key !== "Tab") return;
          const t = e.target as HTMLTextAreaElement;
          if (t.tagName !== "TEXTAREA") return;
          e.preventDefault();
          const a = t.selectionStart, b = t.selectionEnd;
          c.text = t.value.slice(0, a) + "\t" + t.value.slice(b);
          requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = a + 1; });
        } : undefined}>
        <TextBox {...(fill ? { x: 0, y: 0, w: undefined, h: undefined } : box)} className={fill ? "!inset-0 !h-full !w-full" : undefined}
          value={c.text} onChange={(v) => c.text = v} label={s.name} onBlur={() => f.fire(s.name, "Leave")}
          multiline={s.multiline} readOnly={c.readOnly} disabled={dis} password={!!s.passwordChar} maxLength={s.maxLength || undefined}
          mono={s.multiline && c.readOnly} /></span>;
    }
    case "ComboBox":
      if (s.dropDownStyle === 2)
        return <DropDown {...box} label={s.name} disabled={dis}
          items={c.items.map((it, i) => ({ value: String(i), label: display(it) }))}
          value={c.selectedIndex >= 0 ? String(c.selectedIndex) : null}
          onChange={(v) => { f.fire(s.name, "DropDown"); c.selectedIndex = Number(v); }} />;
      return <EditCombo {...box} label={s.name} disabled={dis} items={c.items.map(display)} value={c.text} onChange={(v) => c.text = v} onOpen={() => f.fire(s.name, "DropDown")} />;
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
      return <ListBoxCtl {...box} label={s.name} items={c.items.map((it, i) => ({ value: String(i), label: display(it) }))}
        value={c.selectedIndex >= 0 ? String(c.selectedIndex) : null} onChange={(v) => c.selectedIndex = Number(v)} />;
    case "CheckedListBox":
      return <CheckedList f={f} c={c} dis={dis} />;
    case "DataGridView":
      return <Grid {...box} label={s.name} columns={(s.columns ?? []).map((col) => ({ header: col.header }))}
        rows={c.rows.map((r, i) => ({ key: String(i), cells: r.cells }))} selected={c.selectedIndex}
        onSelect={(i) => c.selectRow(i)} onDoubleClick={(i) => f.fire(s.name, "CellDoubleClick", i)} />;
    case "GroupBox":
      return <GroupBox {...box} title={c.text}>
        {s.children && wrap(<FormBody f={f} controls={s.children} />)}
      </GroupBox>;
    case "Panel":
      return <Panel {...(s.dock === 5 ? { x: 0, y: 0 } : box)} className={s.dock === 5 ? "!inset-0 !h-auto !w-auto" : undefined} border={!!s.borderStyle}>
        {s.children && wrap(<FormBody f={f} controls={s.children} />)}{wrap(c.content)}
      </Panel>;
    case "PictureBox":
      return <div style={at(box)} className="grid place-items-center overflow-hidden rounded border border-[var(--app-border)] bg-white">
        {c.image && <img src={c.image} alt="" className="max-h-full max-w-full [image-rendering:pixelated]" />}</div>;
    case "ProgressBar":
      return <div style={at(box)} className="overflow-hidden rounded border border-[var(--app-border)] bg-[var(--ui-muted)]" role="progressbar" aria-valuenow={c.value}>
        <div className="h-full bg-[var(--ui-primary)] transition-[width]" style={{ width: `${(c.value / (c.max || 100)) * 100}%` }} /></div>;
    case "StatusStrip":
      return <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: s.h }}
        className="flex items-center border-t border-[var(--app-border)] bg-[var(--app-bg)] px-2 text-ui-body">{c.text}</div>;
    case "TabPage":
    case "TabControl":
      return null; // MainForm рисует вкладки сам (боковой список lstTabs)
    default:
      return null;
  }
}

/** Рендер содержимого формы/контейнера по разметке. */
export function FormBody({ f, controls }: { f: FormModel; controls?: Spec[] }) {
  return <>{(controls ?? f.spec.controls).map((s) => <Control key={s.name} f={f} s={s} />)}</>;
}

/** UserControl в Panel: относительный контейнер размером с разметку. */
export function UserControlBody({ f }: { f: FormModel }) {
  return <div className="absolute inset-0"><FormBody f={f} /></div>;
}
