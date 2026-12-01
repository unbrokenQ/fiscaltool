import spec from "@/gen/IntegrationsEditorDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getArray, type J } from "@/lib/json";
import { askYesNo, showError } from "@/ui/window";
import { Integration } from "@/controls/integrations";
import { MainForm } from "../MainForm";
import { AddIntegrationDialog } from "./AddIntegrationDialog";

export class IntegrationsEditorDialog extends WinDialog {
  private integrations: Integration[] = [];
  private currentIntegration: Integration | null = null;
  private ignoreNextChange = false;
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { return this.loadIntegrationSettings(); }

  private async loadIntegrationSettings() {
    try {
      await this.checkIntegration();
      const response = await makeRequest(fiscalRoutes.config.getIntegrationSettings, null);
      if (response == null) return;
      this.integrations = getArray(response, "integrations").filter((t) => t && typeof t === "object").map((t: J) => new Integration(t));
      this.c.lstIntegrations.setItems(this.integrations);
      if (this.integrations.length > 0) {
        this.ignoreNextChange = true;
        if (this.c.lstIntegrations.selectedIndex >= 0) await this.refreshIntegration();
        else this.c.lstIntegrations.selectedIndex = 0;
      }
    } catch (e) { await showError(e); }
  }
  private async saveIntegrationSettings() {
    try {
      this.updateIntegrationFields();
      await makeRequest(fiscalRoutes.config.setIntegrationSettings, { integrations: this.integrations.map((t) => t.toJson()) });
      this.currentIntegration?.reset();
    } catch (e) { await showError(e); }
  }
  private updateIntegrationFields() { if (this.currentIntegration) this.currentIntegration.enabled = this.c.chkEnabled.checked; }
  private async checkIntegration() {
    this.updateIntegrationFields();
    if (!this.ignoreNextChange && this.currentIntegration?.isChanged && await askYesNo("Вы хотите сохранить изменения в интеграции?"))
      await this.saveIntegrationSettings();
    setTimeout(() => { this.ignoreNextChange = false; });
  }
  private async refreshIntegration() {
    try {
      await this.checkIntegration();
      if (!this.ignoreNextChange) this.currentIntegration?.reset();
      this.currentIntegration?.hidePanel(this.c.pnlContainer);
      this.currentIntegration = this.c.lstIntegrations.selectedItem as Integration | null;
      if (this.currentIntegration) {
        this.c.chkEnabled.checked = this.currentIntegration.enabled;
        await this.currentIntegration.showPanel(MainForm.instance.platform, this.c.pnlContainer);
      } else this.c.chkEnabled.checked = false;
    } catch (e) { await showError(e); }
  }

  protected handlers() {
    return {
      lstIntegrations_SelectedIndexChanged: () => this.refreshIntegration(),
      btnAdd_Click: async () => {
        try {
          const dialog = new AddIntegrationDialog(MainForm.instance.platform);
          if (await dialog.showDialog()) {
            const item = Integration.create(dialog.integrationType, dialog.integrationName);
            if (this.integrations.some((p) => p.id.toLowerCase() === item.id.toLowerCase())) throw new Error("Интеграция с таким идентификатором уже существует.");
            this.integrations.push(item);
            this.c.lstIntegrations.addItem(item);
            this.c.lstIntegrations.selectedItem = item;
            setTimeout(async () => { this.ignoreNextChange = true; await this.refreshIntegration(); });
          }
        } catch (e) { await showError(e); }
      },
      btnDelete_Click: async () => {
        const sel = this.c.lstIntegrations.selectedItem as Integration | null;
        if (sel != null && await askYesNo("Вы точно хотите удалить эту интеграцию?")) {
          const i = this.integrations.indexOf(sel);
          this.integrations.splice(i, 1);
          this.ignoreNextChange = true;
          this.c.lstIntegrations.setItems(this.integrations);
          if (this.integrations.length) { this.ignoreNextChange = true; this.c.lstIntegrations.selectedIndex = Math.min(i, this.integrations.length - 1); }
          this.ignoreNextChange = true;
          await this.refreshIntegration();
        }
      },
      btnSet_Click: () => this.saveIntegrationSettings(),
      btnLoad_Click: () => this.loadIntegrationSettings(),
    };
  }
}
