import spec from "@/gen/EditSectionCounterDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getInt, getString, parseIntStrict, type J } from "@/lib/json";
import { showError } from "@/ui/window";
import { MainForm } from "../MainForm";

type Kv = { Key: number; Value: string };

export class EditSectionCounterDialog extends WinDialog {
  private oldId: number | null = null;
  constructor(private fmNumber: string, data: J | null, paymentTypes: Map<number, string>, _map: J[]) {
    super(spec as unknown as FormSpec);
    const list: Kv[] = [...paymentTypes].map(([Key, Value]) => ({ Key, Value }));
    this.c.cmbPaymentType.setItems(list);
    if (list.length) this.c.cmbPaymentType.selectedIndex = 0;
    try {
      if (data == null) return;
      this.oldId = getInt(data, "id");
      this.c.txtID.value = this.oldId;
      this.c.txtName.text = getString(data, "name");
      const pt = getInt(data, "paymentType");
      this.c.cmbPaymentType.selectedIndex = list.findIndex((i) => i.Key === pt);
      try { const n = getInt(data, "cashSectionMap"); if (n >= 0) this.c.txtCashMap.text = String(n); } catch { /* нет поля */ }
      try { const n = getInt(data, "cashlessSectionMap"); if (n >= 0) this.c.txtCashlessMap.text = String(n); } catch { /* нет поля */ }
    } catch { /* как в оригинале */ }
  }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        try {
          const name = this.c.txtName.text.trim();
          if (!name) throw new Error("Введите наименование счётчика");
          if (this.c.cmbPaymentType.selectedIndex < 0) throw new Error("Выберите тип платежа");
          const cashMap = this.c.txtCashMap.text.trim();
          const cashlessMap = this.c.txtCashlessMap.text.trim();
          const param: J = {
            fmNumber: this.fmNumber,
            id: Math.trunc(this.c.txtID.value),
            name,
            paymentType: (this.c.cmbPaymentType.selectedItem as Kv).Key,
            cashSectionMap: cashMap ? parseIntStrict(cashMap) : -1,
            cashlessSectionMap: cashlessMap ? parseIntStrict(cashlessMap) : -1,
          };
          if (this.oldId != null) param.oldId = this.oldId;
          if (await makeRequest(fiscalRoutes.config.addOrEditSectionCounter, param) != null) {
            await MainForm.instance.loadSectionCounters();
            this.close(true);
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
