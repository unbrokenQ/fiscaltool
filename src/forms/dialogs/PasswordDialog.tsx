import spec from "@/gen/PasswordDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";

export class PasswordDialog extends WinDialog {
  password = "";
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() { this.c.txtPassword.focus(); }
  protected handlers() {
    return {
      "btnCancel.Click": () => this.close(null),
      "btnOk.Click": () => {
        this.password = this.c.txtPassword.text.trim();
        if (this.password) this.close(true);
      },
    };
  }
}
