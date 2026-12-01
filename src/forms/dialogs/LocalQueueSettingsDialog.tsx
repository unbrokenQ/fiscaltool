import spec from "@/gen/LocalQueueSettingsDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getBool } from "@/lib/json";
import { askYesNo } from "@/ui/window";
import { MainForm } from "../MainForm";

export class LocalQueueSettingsDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() {
    setTimeout(async () => {
      this.c.cmbFmNumber.setItems(MainForm.instance.fmNumbers);
      this.c.cmbFmNumber.selectedIndex = 0;
      await this.loadSettings();
    });
  }
  private get fm() { return this.c.cmbFmNumber.selectedItem == null ? null : String(this.c.cmbFmNumber.selectedItem); }
  private async loadSettings() {
    const fmNumber = this.fm;
    if (fmNumber) {
      const response = await makeRequest(fiscalRoutes.config.getLocalQueueParameters, { fmNumber });
      this.c.chkUseLocalQueue.checked = false;
      if (response != null) this.c.chkUseLocalQueue.checked = getBool(response, "useLocalQueue");
    }
  }
  protected handlers() {
    return {
      btnRefresh_Click: () => this.loadSettings(),
      btnSave_Click: () => makeRequest(fiscalRoutes.config.setLocalQueueParameters, { fmNumber: this.fm, useLocalQueue: this.c.chkUseLocalQueue.checked }),
      btnTestLoad_Click: async () => {
        if (await askYesNo("Внимание! Нагрузочное тестирование будет продолжаться до заполнения очереди! Продолжать?", "Подтверждение"))
          await makeRequest(fiscalRoutes.config.testQueueLoad, null);
      },
      btnClearLocalQueue_Click: async () => {
        if (await askYesNo("Очистить локальную очередь?", "Подтверждение")) await makeRequest(fiscalRoutes.config.clearLocalQueue, null);
      },
    };
  }
}
