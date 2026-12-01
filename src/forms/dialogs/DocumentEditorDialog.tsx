import { useState } from "react";
import spec from "@/gen/DocumentEditorDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getArray, getString, type J } from "@/lib/json";
import { askYesNo, messageBox, showError, showInfo } from "@/ui/window";
import { Lbl, Num, TextBox } from "@/ui/kit";
import { base64ToBytes, bytesToBase64, saveBinaryFile } from "@/lib/files";
import {
  FnRecord, STLVField, TLVField, bytesToHex, fdecFromString, fdecToString, fieldLength, fieldType, hexToBytes, tagName,
  type BinaryField, type FDecimal,
} from "@/lib/fn";
import { MainForm } from "../MainForm";

const pad = (n: number, l = 2) => String(n).padStart(l, "0");
/** DateTimePicker CustomFormat "dd.MM.yyyy HH:mm:ss" (значение UNIXTIME — UTC). */
const fmtDate = (d: Date) =>
  `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
function parseDate(s: string): Date {
  const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(s.trim());
  if (!m) throw new Error("String was not recognized as a valid DateTime.");
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]));
  if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) throw new Error("String was not recognized as a valid DateTime.");
  return d;
}

type Commit = (make: () => TLVField) => void;

/** Редактор значения TLV-поля (NumericUpDown / MaskedTextBox / DateTimePicker / TextBox по типу тега). */
function FieldEditor({ field, x, y, commit }: { field: TLVField; x: number; y: number; commit: Commit }) {
  const type = fieldType(field.tag);
  const disabled = field.tag === 1209; // DATA_FORMAT_VERSION
  const box = { x, y, w: 200, h: 20 };
  const [num, setNum] = useState<number>(() =>
    type === "FVLN" ? Number(fdecToString(field.value as FDecimal)) : type === "VLN" ? Number(field.value as bigint) : Number(field.value));
  const [text, setText] = useState<string>(() => {
    switch (type) {
      case "BITMASK": { const bits = fieldLength(field.tag) === 1 ? 8 : 16; return Number(field.value).toString(2).padStart(bits, "0"); }
      case "UNIXTIME": return fmtDate(field.value as Date);
      case "STRING": return field.value as string;
      case "BYTEARRAY": return bytesToHex(field.value as Uint8Array);
      default: return "";
    }
  });
  const tag = field.tag;
  switch (type) {
    case "BYTE": case "UINT16": case "UINT32": case "VLN": case "FVLN": {
      const max = type === "BYTE" ? 255 : type === "UINT16" ? 65535 : type === "VLN" ? Number.MAX_SAFE_INTEGER : 4294967295;
      return <Num {...box} value={num} min={0} max={max} decimals={type === "FVLN" ? 4 : 0} disabled={disabled} label={tagName(tag)}
        onChange={(v) => {
          setNum(v);
          commit(() => type === "VLN" ? TLVField.make(tag, "VLN", BigInt(Math.trunc(v)))
            : type === "FVLN" ? TLVField.make(tag, "FVLN", fdecFromString(v.toFixed(4)))
            : TLVField.make(tag, type, Math.trunc(v)));
        }} />;
    }
    case "BITMASK": {
      const bits = fieldLength(tag) === 1 ? 8 : 16;
      return <TextBox {...box} mono value={text} maxLength={bits} disabled={disabled} label={tagName(tag)}
        onChange={(v) => setText(v.replace(/[^01]/g, ""))}
        onBlur={() => commit(() => TLVField.make(tag, "BITMASK", parseInt(text.padEnd(bits, "0"), 2)))} />;
    }
    case "UNIXTIME":
      return <TextBox {...box} value={text} maxLength={19} disabled={disabled} label={tagName(tag)} onChange={setText}
        onBlur={() => commit(() => TLVField.make(tag, "UNIXTIME", parseDate(text)))} />;
    case "STRING":
      return <TextBox {...box} value={text} maxLength={fieldLength(tag)} disabled={disabled} label={tagName(tag)} onChange={setText}
        onBlur={() => commit(() => TLVField.make(tag, "STRING", text))} />;
    case "BYTEARRAY":
      return <TextBox {...box} mono value={text} maxLength={fieldLength(tag) * 2} disabled={disabled} label={tagName(tag)} onChange={setText}
        onBlur={() => commit(() => TLVField.make(tag, "BYTEARRAY", hexToBytes(text)))} />;
    default:
      return null;
  }
}

export class DocumentEditorDialog extends WinDialog {
  private currentDocument: FnRecord | null = null;
  private currentDocumentId = 0;
  private renderKey = 0;
  constructor() { super(spec as unknown as FormSpec); }

  private fm(zeroIsEmpty: boolean) {
    const i = this.c.cmbFmNumber.selectedIndex;
    return (zeroIsEmpty ? i === 0 : i < 0) ? "" : this.c.cmbFmNumber.text;
  }
  private setButtons(v: boolean) { this.c.btnReset.enabled = v; this.c.btnSave.enabled = v; this.c.btnDelete.enabled = v; }

  onLoad() {
    this.c.cmbFmNumber.setItems(MainForm.instance.fmNumbers);
    if (this.c.cmbFmNumber.items.length > 0) this.c.cmbFmNumber.selectedIndex = 0;
    else return this.loadDocuments();
  }

  protected handlers() {
    return {
      btnRefreshDocuments_Click: () => this.loadDocuments(),
      cmbFmNumber_SelectedIndexChanged: async () => { if (this.c.cmbFmNumber.selectedIndex >= 0) await this.loadDocuments(); },
      lstDocuments_SelectedIndexChanged: async () => { this.setButtons(false); await this.loadDocument(); },
      btnReset_Click: () => this.loadDocument(),
      btnSave_Click: async () => {
        const doc = this.currentDocument;
        if (!doc) return;
        doc.setSignature(new Uint8Array(8), 0);
        if (await makeRequest(fiscalRoutes.config.uploadQueueDocument, {
          fmNumber: this.fm(false), id: this.currentDocumentId, document: bytesToBase64(doc.serialize(true, true)),
        }) != null) await showInfo("Документ успешно сохранён.");
      },
      btnDelete_Click: async () => {
        if (!this.currentDocument) return;
        if (!await askYesNo(`Вы точно хотите удалить документ ${this.currentDocumentId}?`, "Удаление", "warning")) return;
        if (await makeRequest(fiscalRoutes.config.uploadQueueDocument, {
          fmNumber: this.fm(false), id: this.currentDocumentId, document: null, delete: true,
        }) != null) await showInfo("Документ успешно удалён.");
        await this.loadDocuments();
      },
      btnExport_Click: async () => {
        if (!this.currentDocument) return;
        try {
          await saveBinaryFile(this.currentDocument.serialize(true, true), [{ name: "Файлы TLV", extensions: ["tlv"] }], `${this.currentDocumentId}.tlv`);
        } catch (e) { await showError(e); }
      },
    };
  }

  private async loadDocuments() {
    this.setButtons(false);
    const documents = await makeRequest(fiscalRoutes.config.getQueueDocuments, { fmNumber: this.fm(true) });
    if (documents != null) {
      this.c.lstDocuments.setItems(getArray(documents, "documents").filter((t) => t && typeof t === "object")
        .map((t: J) => String(Math.trunc(Number(t.id ?? 0)))));
    }
  }

  private async loadDocument() {
    if (this.c.lstDocuments.selectedIndex < 0) return;
    const document = await makeRequest(fiscalRoutes.config.getQueueDocument, {
      fmNumber: this.fm(true), id: Number(String(this.c.lstDocuments.selectedItem)),
    });
    if (document != null) {
      this.setButtons(true);
      try {
        this.currentDocument = FnRecord.deserialize(base64ToBytes(getString(document, "document")), true);
        const fd = this.currentDocument.getTLV(1040);
        if (!fd) throw new Error("Object reference not set to an instance of an object.");
        this.currentDocumentId = Number(fd.value);
        this.updateDocument();
      } catch (e) { await showError(e); }
    }
  }

  private walkDeleteField(fields: BinaryField[], field: TLVField): boolean {
    const i = fields.indexOf(field);
    if (i >= 0) { fields.splice(i, 1); return true; }
    return fields.some((f) => f instanceof STLVField && this.walkDeleteField(f.fields, field));
  }

  private async onDeleteField(field: TLVField) {
    const a = await messageBox(`Вы точно хотите удалить поле ${tagName(field.tag)}?`, "Удаление поля", "yesno", "question");
    if (a !== "yes" || !this.currentDocument) return;
    this.walkDeleteField(this.currentDocument.fields, field);
    this.updateDocument();
  }

  private updateDocument() {
    const doc = this.currentDocument!;
    const nodes: React.ReactNode[] = [<Lbl key="type" x={0} y={0} w={250} h={20}>{doc.typeName}</Lbl>];
    let y = 0;
    const add = (field: BinaryField, x: number) => {
      y += 25;
      if (field instanceof TLVField) {
        const rowCommit: Commit = (make) => { try { field.copyFrom(make()); } catch (e) { void showError(e); } };
        nodes.push(
          <Lbl key={`l${y}`} x={x} y={y} w={225} h={20}>{tagName(field.tag)}</Lbl>,
          <button key={`x${y}`} type="button" onClick={() => void this.onDeleteField(field)} title="Удалить поле"
            style={{ position: "absolute", left: x, top: y, width: 10, height: 10, fontSize: 7, lineHeight: "10px" }}
            className="z-10 cursor-pointer rounded-sm bg-[var(--ui-muted)] p-0 text-center text-[var(--ui-foreground)] hover:bg-[var(--app-danger)] hover:text-white">X</button>,
          <FieldEditor key={`e${y}`} field={field} x={x + 225} y={y} commit={rowCommit} />,
        );
      } else {
        nodes.push(<Lbl key={`s${y}`} x={x} y={y} w={350} h={20}>{tagName(field.tag)}</Lbl>);
        for (const f of field.fields) add(f, x + 15);
      }
    };
    for (const f of doc.fields) add(f, 0);
    const k = ++this.renderKey;
    this.c.pnlDocument.content = (
      <div key={k} className="absolute inset-0 overflow-auto">
        <div style={{ position: "relative", height: y + 30, minWidth: 650 }}>{nodes}</div>
      </div>
    );
  }
}
