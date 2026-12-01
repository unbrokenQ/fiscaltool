import spec from "@/gen/RestoreBackupDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { showError, showInfo } from "@/ui/window";
import { MainForm } from "../MainForm";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class RestoreBackupDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { this.c.txtUsername.focus(); }
  protected handlers() {
    return {
      btnOk_Click: async () => {
        try {
          const param = {
            registrationNumber: this.c.txtRegistrationNumber.text.trim(),
            fmNumber: this.c.txtFMNumber.text.trim(),
            username: this.c.txtUsername.text.trim(),
            password: this.c.txtPassword.text.trim(),
            servicePassword: this.c.txtServicePassword.text.trim(),
          };
          if (await makeRequest(fiscalRoutes.config.restoreBackup, param) == null) return;
          for (const k of Object.values(this.c)) k.enabled = false;
          await sleep(500);
          for (let i = 0; i < 20; i++) {
            await sleep(300);
            if (await makeRequest(fiscalRoutes.config.getCoreInfo, null, { showError: false }) != null) break;
          }
          await showInfo("Данные восстановлены");
          this.close(true);
          await MainForm.instance.loadCoreInfo();
          await MainForm.instance.loadRegistrations();
        } catch (e) { await showError(e); }
      },
      btnCancel_Click: () => this.close(null),
    };
  }
}
