import * as React from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteTrigger,
} from "@ui-sdk/react/autocomplete";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import { TimeInput } from "@ui-sdk/react/time-input";
import { DateInput } from "@ui-sdk/react/date-input";
import { Listbox, ListboxItem } from "@ui-sdk/react/listbox";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
} from "@ui-sdk/react/menu";
import { cn } from "@/lib/utils";

import { at, type Box } from "./box";

export type Item = string | { value: string; label: string };

/**
 * Текст поля ввода, обновляемый сразу в событии ввода.
 * Модель формы оповещает React через microtask, то есть уже после события. Если отдавать полю
 * только значение модели, React на мгновение возвращает в DOM старый текст и курсор прыгает в конец.
 * Значение, пришедшее из модели (загрузка, нормализация, отказ), заменяет черновик.
 */
function useDraft(value: string, onChange?: (v: string) => void) {
  const [draft, setDraft] = React.useState(value);
  const [synced, setSynced] = React.useState(value);
  if (value !== synced) { setSynced(value); setDraft(value); }
  const change = (v: string) => { setDraft(v); setSynced(v); onChange?.(v); };
  return [draft, change] as const;
}
const val = (i: Item) => (typeof i === "string" ? i : i.value);
const lab = (i: Item) => (typeof i === "string" ? i : i.label);

export function Btn(
  p: Box & {
    children: React.ReactNode;
    onClick?: () => unknown;
    disabled?: boolean;
    solid?: boolean;
    onMouseDown?: React.MouseEventHandler;
    onMouseLeave?: React.MouseEventHandler;
    title?: string;
    bold?: boolean;
  },
) {
  if (p.hidden) return null;
  return (
    <Button
      style={{ ...at(p), height: p.h ?? 23 }}
      className={cn(
        "min-w-0 overflow-hidden whitespace-nowrap px-2 text-ui-body",
        p.bold && "font-bold",
        p.className,
      )}
      data-variant={p.solid ? "solid" : undefined}
      disabled={p.disabled}
      title={
        p.title ?? (typeof p.children === "string" ? p.children : undefined)
      }
      onMouseDown={p.onMouseDown}
      onMouseLeave={p.onMouseLeave}
      onClick={p.onClick ? () => p.onClick!() : undefined}
    >
      {p.children}
    </Button>
  );
}

export function Lbl(
  p: Box & { children: React.ReactNode; bold?: boolean; muted?: boolean },
) {
  if (p.hidden) return null;
  return (
    <span
      style={{ ...at(p), whiteSpace: p.w ? "normal" : "nowrap" }}
      className={cn(
        "text-ui-body leading-3.75",
        p.bold && "font-semibold",
        p.muted && "text-(--ui-muted-foreground)",
        p.className,
      )}
    >
      {p.children}
    </span>
  );
}

export function TextBox(
  p: Box & {
    value: string;
    onChange?: (v: string) => void;
    multiline?: boolean;
    readOnly?: boolean;
    password?: boolean;
    maxLength?: number;
    disabled?: boolean;
    mono?: boolean;
    label?: string;
    autoFocus?: boolean;
    placeholder?: string;
    onBlur?: () => void;
    inputEvents?: Pick<React.DOMAttributes<HTMLInputElement | HTMLTextAreaElement>, "onKeyUp" | "onMouseUp" | "onInput">;
  },
) {
  const [text, setText] = useDraft(p.value ?? "", p.onChange);
  if (p.hidden) return null;
  const common = {
    ...p.inputEvents,
    "aria-label": p.label,
    value: text,
    readOnly: p.readOnly,
    disabled: p.disabled,
    maxLength: p.maxLength,
    autoFocus: p.autoFocus,
    placeholder: p.placeholder,
    spellCheck: false,
    onBlur: p.onBlur,
  };
  if (p.multiline) {
    return (
      <Textarea
        {...common}
        style={{ ...at(p), height: p.h }}
        className={cn(
          "px-2 py-1 text-ui-body",
          p.mono && "font-mono text-ui-small",
          p.className,
        )}
        onChange={(e) => setText(e.currentTarget.value)}
      />
    );
  }
  return (
    <Input
      {...common}
      type={p.password ? "password" : "text"}
      style={{ ...at(p), height: p.h ?? 23 }}
      className={cn("px-2 text-ui-body", p.mono && "font-mono", p.className)}
      onChange={(e) => setText(e.currentTarget.value)}
    />
  );
}

/** ComboBox с DropDownStyle = DropDownList. value=null — ничего не выбрано. */
export function DropDown(
  p: Box & {
    items: Item[];
    value: string | null;
    onChange?: (v: string) => void;
    disabled?: boolean;
    label?: string;
    placeholder?: string;
  },
) {
  if (p.hidden) return null;
  const items = p.items.map((i) => ({ value: val(i), label: lab(i) }));
  return (
    <div style={{ ...at(p), height: p.h ?? 23 }} className={p.className}>
      <Select
        items={items}
        value={p.value}
        disabled={p.disabled}
        placeholder={p.placeholder ?? ""}
        onValueChange={(v) => {
          if (v != null) p.onChange?.(String(v));
        }}
      >
        <SelectTrigger
          aria-label={p.label}
          className="h-full w-full min-w-0 overflow-hidden whitespace-nowrap px-2 text-ui-body"
        >
          <SelectValue className="min-w-0 truncate" />
        </SelectTrigger>
        <SelectContent className="min-w-(--anchor-width) text-ui-body">
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value} className="py-1">
              {i.label}
              <SelectItemIndicator />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** ComboBox с DropDownStyle = DropDown: свободный текст + список вариантов. */
export function EditCombo(
  p: Box & {
    items: string[];
    value: string;
    onChange: (v: string) => void;
    disabled?: boolean;
    label?: string;
    onOpen?: () => void;
  },
) {
  const value = p.value ?? "";
  // Управляемый Autocomplete рисует поле из своего хранилища, которое догоняет value только
  // на следующем рендере: промежуточный рендер со старым текстом сбрасывает курсор в конец.
  // Поэтому при вводе поле неуправляемое, а значение, заданное моделью (загрузка, выбор адреса),
  // пересоздаёт его с новым текстом.
  const [typed, setTyped] = React.useState(value);
  const [seen, setSeen] = React.useState(value);
  const [epoch, setEpoch] = React.useState(0);
  if (value !== seen) {
    setSeen(value);
    if (value !== typed) { setTyped(value); setEpoch(epoch + 1); }
  }
  if (p.hidden) return null;
  return (
    <div
      style={{ ...at(p), height: p.h ?? 23 }}
      className={cn("flex", p.className)}
    >
      <Autocomplete
        key={epoch}
        defaultValue={value}
        onValueChange={(v) => { setTyped(v); p.onChange(v); }}
        disabled={p.disabled}
        filter={false}
        onOpenChange={(open, d) => {
          // WinForms: ввод текста не раскрывает список, только кнопка/стрелка (Alt+↓, F4).
          if (open && d.reason === "input-change") {
            d.cancel();
            return;
          }
          if (open) p.onOpen?.();
        }}
      >
        <AutocompleteInput
          aria-label={p.label}
          className="h-full min-w-0 flex-1 px-2 text-ui-body"
          spellCheck={false}
        />
        <AutocompleteTrigger
          aria-label="Показать варианты"
          className="h-full"
        />
        <AutocompleteContent className="min-w-(--anchor-width) text-ui-body">
          <AutocompleteList>
            {p.items.map((i) => (
              <AutocompleteItem key={i} value={i} className="py-1">
                {i}
              </AutocompleteItem>
            ))}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </div>
  );
}

export function Check(
  p: Box & {
    label: React.ReactNode;
    checked: boolean;
    onChange?: (v: boolean) => void;
    disabled?: boolean;
  },
) {
  if (p.hidden) return null;
  return (
    <label
      style={{ ...at(p), height: p.h ?? 19 }}
      className={cn(
        "flex items-center gap-1.5 text-ui-body whitespace-nowrap",
        p.disabled && "opacity-50",
        p.className,
      )}
    >
      <Checkbox
        checked={p.checked}
        disabled={p.disabled}
        onCheckedChange={(v) => p.onChange?.(v === true)}
      >
        <CheckboxIndicator />
      </Checkbox>
      {p.label}
    </label>
  );
}

export function RadioOpt(
  p: Box & {
    label: string;
    checked: boolean;
    onChange: () => void;
    disabled?: boolean;
  },
) {
  if (p.hidden) return null;
  return (
    <RadioGroup
      value={p.checked ? "on" : null}
      onValueChange={() => p.onChange()}
      disabled={p.disabled}
      aria-label={p.label}
      style={{ ...at(p), height: p.h ?? 19 }}
      className="flex items-center"
    >
      <label className="flex items-center gap-1.5 text-ui-body whitespace-nowrap">
        <Radio value="on">
          <RadioIndicator />
        </Radio>
        {p.label}
      </label>
    </RadioGroup>
  );
}

/** NumericUpDown. */
export function Num(
  p: Box & {
    value: number;
    onChange: (v: number) => void;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    label?: string;
    decimals?: number;
  },
) {
  if (p.hidden) return null;
  const min = p.min ?? 0,
    max = p.max ?? 100;
  return (
    <NumberInput
      value={p.value}
      min={min}
      max={max}
      step={p.step ?? 1}
      disabled={p.disabled}
      format={{ maximumFractionDigits: p.decimals ?? 0, useGrouping: false }}
      onValueChange={(v) => p.onChange(v == null ? min : v)}
      style={{ ...at(p), height: p.h ?? 23 }}
      className={p.className}
    >
      <NumberInputGroup className="h-full w-full text-ui-body">
        <NumberInputDecrement aria-label="Уменьшить" />
        <NumberInputControl
          aria-label={p.label}
          className="min-w-0 px-1 text-center"
        />
        <NumberInputIncrement aria-label="Увеличить" />
      </NumberInputGroup>
    </NumberInput>
  );
}

/** DateTimePicker с CustomFormat "HH:mm" и ShowUpDown. Значение "HH:mm". */
export function TimeBox(
  p: Box & {
    value: string;
    onChange: (v: string) => void;
    disabled?: boolean;
    label?: string;
  },
) {
  if (p.hidden) return null;
  return (
    <div style={{ ...at(p), height: p.h ?? 23 }}>
      <TimeInput
        aria-label={p.label}
        hourCycle={24}
        value={p.value}
        disabled={p.disabled}
        onValueChange={(v) => {
          if (v) p.onChange(v);
        }}
        className="h-full w-full px-2 text-ui-body"
      />
    </div>
  );
}

/** DateTimePicker (дата). Значение ISO "yyyy-mm-dd". */
export function DateBox(
  p: Box & {
    value: string;
    onChange: (v: string) => void;
    disabled?: boolean;
    label?: string;
  },
) {
  if (p.hidden) return null;
  return (
    <div style={{ ...at(p), height: p.h ?? 23 }}>
      <DateInput
        aria-label={p.label}
        value={p.value}
        disabled={p.disabled}
        onValueChange={(v) => {
          if (v) p.onChange(v);
        }}
        className="h-full w-full px-2 text-ui-body"
      />
    </div>
  );
}

export interface GridColumn {
  header: string;
  width?: number | string;
}
/** DataGridView: только чтение, выбор целой строки (FullRowSelect). */
export function Grid(
  p: Box & {
    columns: GridColumn[];
    rows: { key: string; cells: React.ReactNode[] }[];
    selected: number;
    onSelect: (index: number) => void;
    onDoubleClick?: (index: number) => void;
    label?: string;
  },
) {
  if (p.hidden) return null;
  const move = (d: number) => {
    if (!p.rows.length) return;
    p.onSelect(
      Math.min(
        p.rows.length - 1,
        Math.max(0, (p.selected < 0 ? -1 : p.selected) + d),
      ),
    );
  };
  return (
    <div style={at(p)} className={cn(
      "overflow-auto rounded-lg border border-(--ui-border) bg-(--ui-background) focus-within:ring-2 focus-within:ring-(--ui-ring)",
      p.className,
    )}>
      <table role="grid" aria-label={p.label} tabIndex={0}
        className="w-full table-fixed border-collapse text-ui-body"
        onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          move(1);
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          move(-1);
        }
        }}>
        <thead className="sticky top-0 z-1 bg-(--app-bg)">
          <tr>
            {p.columns.map((c) => (
              <th
                key={c.header}
                style={{ width: c.width }}
                className="h-8 truncate border-b border-(--app-border) px-3 text-start text-ui-small font-medium text-(--ui-muted-foreground)"
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.rows.map((r, i) => (
            <tr
              key={r.key}
              aria-selected={i === p.selected}
              onMouseDown={() => p.onSelect(i)}
              onDoubleClick={() => p.onDoubleClick?.(i)}
              className={cn(
                "h-8",
                i === p.selected
                  ? "bg-(--app-selected) font-medium"
                  : "hover:bg-(--app-hover)",
              )}
            >
              {r.cells.map((c, j) => (
                <td
                  key={j}
                  className="truncate border-b border-(--app-border) px-3"
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ListBox (одиночный выбор). */
export function ListBoxCtl(
  p: Box & {
    items: Item[];
    value: string | null;
    onChange: (v: string) => void;
    label: string;
    itemClassName?: string;
  },
) {
  if (p.hidden) return null;
  return (
    <Listbox
      aria-label={p.label}
      value={p.value}
      onValueChange={(v) => {
        if (v != null) p.onChange(String(v));
      }}
      style={at(p)}
      className={cn(
        "overflow-y-auto rounded-md border border-(--ui-input) bg-(--ui-background) p-1 text-ui-body",
        p.className,
      )}
    >
      {p.items.map((i) => (
        <ListboxItem
          key={val(i)}
          value={val(i)}
          className={cn(
            "flex h-5.5 cursor-default items-center rounded-sm px-2 data-highlighted:bg-(--app-hover) data-selected:bg-(--app-selected) data-selected:font-medium",
            p.itemClassName,
          )}
        >
          {lab(i)}
        </ListboxItem>
      ))}
    </Listbox>
  );
}

export function GroupBox(
  p: Box & { title: string; children: React.ReactNode },
) {
  if (p.hidden) return null;
  return (
    <fieldset
      style={at(p)}
      className={cn(
        "m-0 rounded-md border border-(--app-border) p-0",
        p.className,
      )}
    >
      <legend className="ml-2 px-1 text-ui-body text-(--ui-muted-foreground">
        {p.title}
      </legend>
      <div className="absolute inset-0">{p.children}</div>
    </fieldset>
  );
}

export function Panel(
  p: Box & { children: React.ReactNode; border?: boolean },
) {
  if (p.hidden) return null;
  return (
    <div
      style={at(p)}
      className={cn(
        p.border && "rounded-md border border-[var(--app-border)]",
        p.className,
      )}
    >
      {p.children}
    </div>
  );
}

/** ContextMenuStrip на контроле. */
export function ContextMenuArea(
  p: Box & {
    items: { label: string; onSelect: () => void }[];
    children: React.ReactNode;
  },
) {
  return (
    <Menu onAction={(v) => p.items[Number(v)]?.onSelect()}>
      <MenuContextTrigger style={at(p)} className="block">
        {p.children}
      </MenuContextTrigger>
      <MenuContent className="min-w-[190px] text-ui-body">
        {p.items.map((i, n) => (
          <MenuItem key={i.label} value={String(n)}>
            {i.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
