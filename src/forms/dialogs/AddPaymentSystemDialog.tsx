import spec from "@/gen/AddPaymentSystemDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";

const ANDROID = ["CCT", "CCT_Web", "posSoft", "unifiedPos", "oDengi", "mkassa", "mkassa_QR", "demir_QR", "token", "kicb",
  "optima", "finik", "optima_QR", "optima_QR2", "minu", "minu_QR", "zeroPay", "slk", "kozen", "eldik_QR", "bakai"];
const ordinal = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export class AddPaymentSystemDialog extends WinDialog {
  paymentSystemName = "";
  paymentSystemType = "";
  constructor(platform: string) {
    super(spec as unknown as FormSpec);
    const cmb = this.c.cmbPaymentSystemType;
    if (platform === "android") cmb.setItems(ANDROID);
    cmb.setItems((cmb.items as string[]).slice().sort((a, b) => a.localeCompare(b, "en", { sensitivity: "variant" }) || ordinal(a, b)));
  }
  onLoad() { this.c.cmbPaymentSystemType.focus(); }
  protected handlers() {
    return {
      "cmbPaymentSystemType.SelectedIndexChanged": () => {
        if (!this.c.txtName.text && this.c.cmbPaymentSystemType.selectedIndex >= 0)
          this.c.txtName.text = this.c.cmbPaymentSystemType.text.replace(/2+$/, "");
      },
      "btnCancel.Click": () => this.close(null),
      "btnOk.Click": () => {
        if (this.c.cmbPaymentSystemType.selectedIndex >= 0) {
          this.paymentSystemType = this.c.cmbPaymentSystemType.text;
          this.paymentSystemName = this.c.txtName.text.trim();
          if (this.paymentSystemName) this.close(true);
        }
      },
    };
  }
}
