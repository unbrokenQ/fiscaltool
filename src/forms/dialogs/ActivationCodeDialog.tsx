import spec from "@/gen/ActivationCodeDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";

export class ActivationCodeDialog extends WinDialog {
  code = "";
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { this.c.txtCode.focus(); }
  protected handlers() {
    return {
      "btnCancel.Click": () => this.close(null),
      "btnOk.Click": () => {
        this.code = this.c.txtCode.text.trim();
        if (this.code) this.close(true);
      },
    };
  }
}
