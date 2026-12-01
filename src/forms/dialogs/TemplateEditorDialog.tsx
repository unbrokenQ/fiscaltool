import spec from "@/gen/TemplateEditorDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getArray, getBool, getObject, getString, has, type J } from "@/lib/json";
import { messageBox, showError, showInfo, askYesNo } from "@/ui/window";
import { InputDialog } from "./InputDialog";

/** Commons.Utils.PrintTemplateDTO */
export class PrintTemplateDTO {
  text: string | null = null;
  constructor(public category: string, public id: string, public isReadonly: boolean) {}
  toJson(): J {
    const o: J = { category: this.category, id: this.id, isReadonly: this.isReadonly };
    if (this.text) o.text = this.text;
    return o;
  }
  static fromJson(json: J) {
    const t = new PrintTemplateDTO(getString(json, "category"), getString(json, "id"), getBool(json, "isReadonly"));
    t.text = has(json, "text") ? getString(json, "text") : null;
    return t;
  }
  equals(o: PrintTemplateDTO | null) { return !!o && o.category === this.category && o.id === this.id; }
  toString() { return this.id; }
}

function checkXml(text: string) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const err = doc.getElementsByTagName("parsererror")[0];
  if (err) throw new Error(err.textContent?.split("\n").find((l) => l.trim()) ?? "Некорректный XML");
}

export class TemplateEditorDialog extends WinDialog {
  private currentTemplates: PrintTemplateDTO[] = [];
  private currentTemplate: PrintTemplateDTO | null = null;
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { this.c.cmbCategory.selectedIndex = 0; }

  private selectTemplate(item: PrintTemplateDTO | null) {
    const i = item ? this.currentTemplates.findIndex((t) => t.equals(item)) : -1;
    this.c.lstTemplates.selectedIndex = i;
  }
  private async loadTemplates() {
    this.currentTemplate = null;
    this.c.btnDelete.enabled = false;
    const templates = await makeRequest(fiscalRoutes.config.printTemplatesREST, { method: "LIST", categoryId: this.c.cmbCategory.text });
    const selected = this.c.lstTemplates.selectedItem as PrintTemplateDTO | null;
    if (templates != null) {
      this.currentTemplates = getArray(templates, "templates").filter((t) => t && typeof t === "object").map((t: J) => PrintTemplateDTO.fromJson(t));
      this.c.lstTemplates.setItems(this.currentTemplates);
      if (this.currentTemplates.length) this.c.lstTemplates.selectedIndex = 0;
      if (selected) this.selectTemplate(selected);
      if (this.c.lstTemplates.selectedIndex < 0 && this.currentTemplates.length > 0) this.c.lstTemplates.selectedIndex = 0;
    }
  }
  private async loadTemplate() {
    if (this.c.lstTemplates.selectedIndex < 0) { this.currentTemplate = null; return; }
    const response = await makeRequest(fiscalRoutes.config.printTemplatesREST, {
      method: "GET", categoryId: this.c.cmbCategory.text, templateId: (this.c.lstTemplates.selectedItem as PrintTemplateDTO).id,
    });
    if (response != null) {
      this.currentTemplate = PrintTemplateDTO.fromJson(getObject(response, "template")!);
      this.c.txtTemplate.text = this.currentTemplate.text ?? "";
      this.c.btnDelete.enabled = !this.currentTemplate.isReadonly;
    } else this.currentTemplate = null;
  }
  private async saveTemplate(loadTemplates: boolean): Promise<boolean> {
    try {
      const t = this.currentTemplate;
      if (t != null) {
        checkXml(this.c.txtTemplate.text);
        const oldText = t.text;
        t.text = this.c.txtTemplate.text;
        if (await makeRequest(fiscalRoutes.config.printTemplatesREST, { method: "SET", template: t.toJson() }) == null) { t.text = oldText; return false; }
        await showInfo("Шаблон успешно сохранён.");
        if (loadTemplates) await this.loadTemplates();
      }
    } catch (e) { await showError(e); return false; }
    return true;
  }
  private async checkForChanges(loadTemplates: boolean): Promise<boolean> {
    if (this.currentTemplate == null) return true;
    if (this.c.txtTemplate.text !== (this.currentTemplate.text ?? "")
      && await messageBox("Имеются несохранённые изменения. Сохранить их?", "Подтверждение", "yesno", "question") === "yes")
      return await this.saveTemplate(loadTemplates);
    return true;
  }
  /** FormClosing: отмена закрытия, если сохранить не удалось. */
  override async close(result: true | null = null) {
    if (!await this.checkForChanges(true)) return;
    super.close(result);
  }

  protected handlers() {
    return {
      btnRefreshTemplates_Click: async () => { if (await this.checkForChanges(false)) await this.loadTemplates(); },
      "cmbCategory.SelectedIndexChanged": async () => { if (this.c.cmbCategory.selectedIndex >= 0) await this.loadTemplates(); },
      "lstTemplates.SelectedIndexChanged": async () => {
        if (await this.checkForChanges(false)) { this.c.btnDelete.enabled = false; await this.loadTemplate(); }
      },
      "btnCreate.Click": async () => {
        const cur = this.currentTemplate;
        if (cur == null) { await showError(new Error("Выберите исходный шаблон для клонирования.")); return; }
        const input = new InputDialog("ID нового шаблона", cur.isReadonly ? cur.id : cur.id + "_copy");
        if (!await input.showDialog()) return;
        const newId = input.input.toLowerCase();
        if (!this.currentTemplates.some((t) => !t.isReadonly && t.id.toLowerCase() === newId)
          || await messageBox("Шаблон с таким ID уже существует. Перезаписать его?", "Подтверждение", "yesno", "question") === "yes") {
          const nt = new PrintTemplateDTO(this.c.cmbCategory.text, input.input, false);
          nt.text = this.c.txtTemplate.text;
          if (await makeRequest(fiscalRoutes.config.printTemplatesREST, { method: "SET", template: nt.toJson() }) != null) {
            await showInfo("Шаблон успешно сохранён.");
            await this.loadTemplates();
            this.selectTemplate(nt);
          }
        }
      },
      "btnSave.Click": () => this.saveTemplate(true),
      "btnDelete.Click": async () => {
        const t = this.currentTemplate;
        if (t != null && await askYesNo(`Вы точно хотите удалить шаблон ${t.id}?`, "Удаление")) {
          t.text = null;
          if (await makeRequest(fiscalRoutes.config.printTemplatesREST, { method: "SET", template: t.toJson() }) != null) {
            await showInfo("Документ успешно удалён.");
            this.currentTemplate = null;
          }
          await this.loadTemplates();
        }
      },
      "txtTemplate.CaretMoved": (line: number, col: number) => { this.c.statusStrip1.text = `Строка: ${line}, позиция: ${col}`; },
    };
  }
}
