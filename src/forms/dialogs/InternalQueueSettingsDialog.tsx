import spec from "@/gen/InternalQueueSettingsDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { askYesNo, messageBox, showError } from "@/ui/window";
import { uriToString } from "@/controls/payments/controls";

export class InternalQueueSettingsDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  async onLoad() {
    this.c.txtUrl.focus();
    const data = await makeRequest(fiscalRoutes.config.getInternalDocumentSettings, null);
    if (data != null) {
      this.c.txtUrl.text = String(data.internalReceiptUploadServer ?? "");
      if ("internalBillQueueLength" in data) this.c.btnClear.text = `Очистить очередь (${data.internalBillQueueLength})`;
    }
  }
  protected handlers() {
    return {
      btnCancel_Click: () => this.close(null),
      btnOk_Click: async () => {
        try {
          const text = this.c.txtUrl.text.trim();
          const url = text ? uriToString(text) : null;
          if (await makeRequest(fiscalRoutes.config.setInternalDocumentSettings, { internalReceiptUploadServer: url ?? "" }) != null) this.close(true);
        } catch (e) { await showError(e); }
      },
      btnClear_Click: async () => {
        try {
          if (await askYesNo("Вы уверены, что хотите очистить очередь?", "Подтверждение") && await makeRequest(fiscalRoutes.config.clearInternalBillQueue, null) != null)
            await messageBox("Очередь успешно очищена", "Успех", "ok", "info");
        } catch (e) { await showError(e); }
      },
    };
  }
}
