import spec from "@/gen/InputDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";

export class InputDialog extends WinDialog {
  input = "";
  constructor(title: string, defaultValue: string) {
    super(spec as unknown as FormSpec);
    this.text = title;
    this.c.txtInput.text = defaultValue;
  }
  onLoad() { this.c.txtInput.focus(); }
  protected handlers() {
    return {
      "btnCancel.Click": () => this.close(null),
      "btnOk.Click": () => {
        this.input = this.c.txtInput.text.trim();
        if (this.input) this.close(true);
      },
    };
  }
}
