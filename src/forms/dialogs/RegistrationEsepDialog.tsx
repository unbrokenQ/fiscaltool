import spec from "@/gen/RegistrationEsepDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import type { J } from "@/lib/json";
import { showError } from "@/ui/window";
import { uriToString } from "@/controls/payments/controls";
import { MainForm, registrationParent } from "../MainForm";

const rnmRegex = /^[0-9]{16}$/;

export class RegistrationEsepDialog extends WinDialog {
  private regData: J | null;
  constructor(regData: J | null, _platform: string) {
    super(spec as unknown as FormSpec);
    this.regData = regData ? registrationParent.get(regData) ?? null : null;
    const r = this.regData;
    if (r != null) {
      this.text = `${this.text} - ${r.registrationNumber ?? ""}`;
      this.c.txtServiceUrl.text = String(r.serviceUrl);
      this.c.txtLogin.text = String(r.login);
      this.c.txtRNM.text = String(r.registrationNumber);
      this.c.txtSerialNumber.text = String(r.serialNumber);
      this.c.chkVatFlag.checked = !("vatFlag" in r) || !!r.vatFlag;
    }
  }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          let url = this.c.txtServiceUrl.text.trim();
          const login = this.c.txtLogin.text.trim();
          const password = this.c.txtPassword.text.trim();
          const rnm = this.c.txtRNM.text.trim();
          const serialNumber = this.c.txtSerialNumber.text.trim();
          const pin = this.c.txtPIN.text.trim();
          if (!url) throw new Error("Адрес сервера не может быть пустым");
          url = uriToString(url);
          if (!login) throw new Error("Логин не может быть пустым");
          if (!password) throw new Error("Пароль не может быть пустым");
          if (!rnmRegex.test(rnm)) throw new Error("Номер РНМ должен состоят из 16 цифр");
          if (!serialNumber) throw new Error("Серийный номер не может быть пустым");
          if (!pin) throw new Error("Пин не может быть пустым");
          const param: J = { serviceUrl: url, login, password, registrationNumber: rnm, serialNumber, pin, vatFlag: this.c.chkVatFlag.checked };
          if (this.regData != null) param.fmNumber = this.regData.fmNumber;
          if (await makeRequest(fiscalRoutes.commons.register, param) != null) {
            this.close(true);
            await MainForm.instance.loadRegistrations();
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
