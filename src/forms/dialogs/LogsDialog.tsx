import spec from "@/gen/LogsDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getString } from "@/lib/json";

export class LogsDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { void this.refreshLogs(); }
  private async refreshLogs() {
    const response = await makeRequest(fiscalRoutes.config.getLogs, null);
    if (response != null) {
      this.c.txtLogs.text = getString(response, "logs").replaceAll("\r", "");
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLTextAreaElement>(`[data-ctl="${this.f.id}:txtLogs"] textarea`);
        if (el) el.scrollTop = el.scrollHeight;
      });
    }
  }
  protected handlers() { return { btnRefresh_Click: () => this.refreshLogs() }; }
}
