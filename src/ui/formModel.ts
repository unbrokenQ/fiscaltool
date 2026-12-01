import type * as React from "react";
import { devlog } from "@/lib/devlog";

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
