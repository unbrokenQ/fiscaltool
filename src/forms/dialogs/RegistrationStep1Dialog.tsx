import spec from "@/gen/RegistrationStep1Dialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import type { J } from "@/lib/json";
import { showError } from "@/ui/window";
import { RegistrationStep2Dialog } from "./RegistrationStep2Dialog";

export class RegistrationStep1Dialog extends WinDialog {
  private registrationNumber: string | null = null;
  constructor(private regData: J | null, private platform: string) {
    super(spec as unknown as FormSpec);
    if (regData != null) {
      this.c.txtUsername.text = String(regData.username);
      this.registrationNumber = String(regData.registrationNumber);
    }
  }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const username = this.c.txtUsername.text.trim();
          const password = this.c.txtPassword.text.trim();
          if (!username) throw new Error("Логин не может быть пустым");
          if (!password) throw new Error("Пароль не может быть пустым");
          const param: J = { username, password, forced: true };
          if (this.registrationNumber) param.registrationNumber = this.registrationNumber;
          const restData = await makeRequest(fiscalRoutes.commons.getRESTData, param, { doNotUseFmNumber: true });
          if (restData != null) {
            this.close(true);
            setTimeout(() => new RegistrationStep2Dialog(username, password, this.platform, restData, this.regData).showDialog());
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
