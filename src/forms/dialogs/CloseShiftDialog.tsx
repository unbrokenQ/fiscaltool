import spec from "@/gen/CloseShiftDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { askYesNo, showError, showInfo } from "@/ui/window";

export class CloseShiftDialog extends WinDialog {
  constructor(private fmNumber: string, fmText: string) {
    super(spec as unknown as FormSpec);
    this.c.txtFmNumber.text = fmText;
  }
  onLoad() { this.c.txtCashierName.focus(); }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const cashierName = this.c.txtCashierName.text.trim();
          if (!cashierName) throw new Error("Имя кассира не может быть пустым");
          if (await askYesNo("Точно хотите закрыть смену?")) {
            if (await makeRequest(fiscalRoutes.shifts.closeDay, { cashierName, fmNumber: this.fmNumber }) != null) {
              await showInfo("Смена закрыта");
              this.close(true);
            }
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
