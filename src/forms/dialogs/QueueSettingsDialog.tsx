import spec from "@/gen/QueueSettingsDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getBool, getInt, getString, has } from "@/lib/json";
import { askYesNo, showError, showInfo } from "@/ui/window";
import { MainForm, isWindowsOrLinux } from "../MainForm";

export class QueueSettingsDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() {
    setTimeout(async () => {
      this.c.cmbFmNumber.setItems(MainForm.instance.fmNumbers);
      this.c.cmbFmNumber.selectedIndex = 0;
      await this.loadDocumentSettings();
    });
  }
  private setGroupEnabled(v: boolean) {
    const g = this.c.grpWindowsDocumentSettings;
    g.enabled = v;
    for (const k of g.spec.children ?? []) this.c[k.name].enabled = (k.name === "chkFmBillQueueSettings" || this.c.chkFmBillQueueSettings.checked);
  }
  private async loadDocumentSettings() {
    const c = this.c;
    this.setGroupEnabled(c.cmbFmNumber.selectedIndex > 0);
    c.chkLogDocumentData.enabled = c.chkLogTransportData.enabled = isWindowsOrLinux(MainForm.instance.platform);
    const d = await makeRequest(fiscalRoutes.config.getDocumentSettings, null);
    if (d == null) return;
    const b = (k: string) => has(d, k) && getBool(d, k);
    c.chkUseTotalCounters.checked = b("useTotalCounters");
    c.chkLogDocumentData.checked = b("logDocumentData");
    c.chkLogTransportData.checked = b("logTransportData");
    c.chkGlobalUploadBills.checked = b("receiptUploadEnabled");
    c.cmbGlobalBillServerUrl.text = has(d, "receiptUploadServer") ? getString(d, "receiptUploadServer") : "";
    if (c.grpWindowsDocumentSettings.enabled) {
      c.chkFmBillQueueSettings.checked = has(d, "fmReceiptUploadEnabled");
      c.grpWindowsDocumentSettings.text = "Настройки для ФМ " + c.cmbFmNumber.text;
      if (c.chkFmBillQueueSettings.checked) {
        c.chkFmUploadBills.checked = b("fmReceiptUploadEnabled");
        c.cmbFmBillServerUrl.text = has(d, "fmReceiptUploadServer") ? getString(d, "fmReceiptUploadServer") : "";
      }
    } else {
      c.chkFmBillQueueSettings.checked = false;
      c.chkFmUploadBills.checked = false;
      c.cmbFmBillServerUrl.text = "";
    }
    this.syncFm();
    if (has(d, "fmBillQueueLength")) c.btnClearBillQueue.text = `Очистить очередь чеков (${getInt(d, "fmBillQueueLength")})`;
  }
  private syncFm() {
    const on = this.c.chkFmBillQueueSettings.checked && this.c.grpWindowsDocumentSettings.enabled;
    this.c.chkFmUploadBills.enabled = this.c.cmbFmBillServerUrl.enabled = on;
  }
  protected handlers() {
    return {
      btnResetDocumentSettings_Click: () => this.loadDocumentSettings(),
      chkFmBillQueueSettings_CheckedChanged: () => this.syncFm(),
      btnClearBillQueue_Click: async () => {
        if (await askYesNo("Вы точно хотите очистить очередь чеков на отправку?") && await makeRequest(fiscalRoutes.config.clearBillQueue, null) != null) {
          await this.loadDocumentSettings();
          await showInfo("Очередь чеков очищена.");
        }
      },
      btnSetDocumentSettings_Click: async () => {
        const c = this.c;
        try {
          const data: Record<string, unknown> = {
            useTotalCounters: c.chkUseTotalCounters.checked,
            logDocumentData: c.chkLogDocumentData.checked,
            logTransportData: c.chkLogTransportData.checked,
          };
          let url = c.cmbGlobalBillServerUrl.text?.trim();
          if (c.chkGlobalUploadBills.checked && !url) throw new Error("Выберите URL сервера чеков");
          data.receiptUploadEnabled = c.chkGlobalUploadBills.checked;
          data.receiptUploadServer = url;
          if (c.chkFmBillQueueSettings.checked) {
            url = c.cmbFmBillServerUrl.text?.trim();
            if (c.chkFmUploadBills.checked && !url) throw new Error("Выберите URL сервера чеков");
            data.fmReceiptUploadEnabled = c.chkFmUploadBills.checked;
            data.fmReceiptUploadServer = url;
          }
          if (await makeRequest(fiscalRoutes.config.setDocumentSettings, data) != null) await showInfo("Настройки документов установлены.");
        } catch (e) { await showError(e); }
      },
    };
  }
}
