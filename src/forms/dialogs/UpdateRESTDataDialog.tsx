import spec from "@/gen/UpdateRESTDataDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getString, type J } from "@/lib/json";
import { showError, showInfo } from "@/ui/window";
import { MainForm } from "../MainForm";

export class UpdateRESTDataDialog extends WinDialog {
  constructor(data: J) {
    super(spec as unknown as FormSpec);
    this.c.txtRNM.text = getString(data, "registrationNumber");
    this.c.txtUsername.text = getString(data, "username");
  }
  onLoad() { this.c.txtUsername.focus(); }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const param: J = { registrationNumber: this.c.txtRNM.text.trim() };
          const username = this.c.txtUsername.text.trim();
          const password = this.c.txtPassword.text.trim();
          if (username) param.username = username;
          if (password) param.password = password;
          if (await makeRequest(fiscalRoutes.commons.updateRESTData, param) != null) {
            await new Promise((r) => setTimeout(r, 1000));
            await showInfo("Данные обновлены");
            this.close(true);
            await MainForm.instance.loadRegistrations();
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
