import spec from "@/gen/ForcedCloseFNDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import type { J } from "@/lib/json";
import { showError } from "@/ui/window";
import { MainForm, isWindowsOrLinux } from "../MainForm";

const fnRegex = /^[0-9]{16}$/;

export class ForcedCloseFNDialog extends WinDialog {
  private isSmartCard = false;
  constructor(data: J) {
    super(spec as unknown as FormSpec);
    try {
      this.isSmartCard = String(data.coreMode) === "SMART_CARD";
      this.c.txtRNM.text = String(data.registrationNumber);
      this.c.txtUsername.text = String(data.registrationData.username);
    } catch { /* как в оригинале */ }
    if (!this.isSmartCard) {
      const h = this.c.pnlSmartCard.spec.h;
      this.c.pnlSmartCard.visible = false;
      this.c.pnlButtons.top = this.c.pnlButtons.top - h;
      this.f.height = this.f.height - h;
    }
  }
  async onLoad() {
    if (isWindowsOrLinux(MainForm.instance.platform) && this.isSmartCard) {
      const data = await MainForm.loadSmartCardsData();
      this.c.cmbSmartCardReader.setItems(data?.[0] ?? []);
      if (this.c.cmbSmartCardReader.items.length > 0) this.c.cmbSmartCardReader.selectedIndex = 0;
    } else {
      this.c.cmbSmartCardReader.visible = false;
      this.c.lblSmartCardReader.visible = false;
    }
  }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const rnm = this.c.txtRNM.text.trim();
          const username = this.c.txtUsername.text.trim();
          const password = this.c.txtPassword.text.trim();
          const serviceCode = this.c.txtServiceCode.text.trim();
          if (!fnRegex.test(rnm)) throw new Error("РНМ должен быть 16 цифрами");
          if (!username) throw new Error("Логин не может быть пустым");
          if (!password) throw new Error("Пароль не может быть пустым");
          const param: J = { username, password, registrationNumber: rnm, serviceCode };
          if (this.c.pnlSmartCard.visible) {
            const pinCode = this.c.txtPinCode.text.trim();
            const cvc = this.c.txtCvc.text.trim();
            if (this.c.cmbSmartCardReader.visible && this.c.cmbSmartCardReader.selectedItem == null) throw new Error("Выберите ридер смарт-карт");
            if (!pinCode) throw new Error("Пин-код не может быть пустым");
            if (!cvc) throw new Error("CVC не может быть пустым");
            const { fmNumber, cardReaderName } = MainForm.parseSmartCardData(this.c.cmbSmartCardReader.text);
            param.fmNumber = fmNumber;
            if (this.c.cmbSmartCardReader.visible) param.smartCardReaderName = cardReaderName;
            param.cardPinCode = pinCode;
            param.cardCVC = cvc;
          }
          if (await makeRequest(fiscalRoutes.config.closeFNForced, param) != null) {
            try {
              await new Promise((r) => setTimeout(r, 1000));
              await makeRequest(fiscalRoutes.commons.selfTest, null);
            } catch (e) { await showError(e); }
            await MainForm.instance.loadCoreInfo();
            this.close(true);
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
