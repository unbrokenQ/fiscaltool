import spec from "@/gen/CloseFNDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getString, type J } from "@/lib/json";
import { askYesNo, showError } from "@/ui/window";
import { MainForm } from "../MainForm";

export class CloseFNDialog extends WinDialog {
  constructor(data: J) {
    super(spec as unknown as FormSpec);
    this.c.txtRNM.text = getString(data, "registrationNumber");
    this.c.txtUsername.text = getString(data, "username");
  }
  onLoad() { this.c.txtCashierName.focus(); }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const rnm = this.c.txtRNM.text.trim();
          const cashierName = this.c.txtCashierName.text.trim();
          if (!cashierName) throw new Error("Имя кассира не может быть пустым");
          if (!await askYesNo("Точно хотите закрыть ФН?")) return;
          const param: J = { cashierName, registrationNumber: rnm };
          const username = this.c.txtUsername.text.trim();
          const password = this.c.txtPassword.text.trim();
          if (username) param.username = username;
          if (password) param.password = password;
          if (await makeRequest(fiscalRoutes.commons.closeFN, param) != null) {
            try {
              await new Promise((r) => setTimeout(r, 1000));
              await makeRequest(fiscalRoutes.commons.selfTest, param);
            } catch (e) { await showError(e); }
            this.close(true);
            await MainForm.instance.loadRegistrations();
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
