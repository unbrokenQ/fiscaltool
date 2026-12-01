import spec from "@/gen/OverrideSettingsDialog.json";
import type { Ctl, FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getBool, getObject, has, type J } from "@/lib/json";
import { MainForm, type TaxRate } from "../MainForm";

const selectCode = (c: Ctl, code: number | null) => { c.selectedIndex = (c.items as TaxRate[]).findIndex((t) => t.code === code); };
const codeOf = (c: Ctl) => (c.selectedItem as TaxRate).code;

export class OverrideSettingsDialog extends WinDialog {
  constructor() { super(spec as unknown as FormSpec); }
  onLoad() {
    setTimeout(async () => {
      const vat = (await MainForm.instance.getVatRates()) ?? [];
      const st = (await MainForm.instance.getStRates()) ?? [];
      for (const [c, list] of [[this.c.cmbVatGoods, vat], [this.c.cmbVatService, vat], [this.c.cmbStGoods, st], [this.c.cmbStService, st]] as const) {
        c.setItems([...list]);
        if (list.length) c.selectedIndex = 0;
      }
      this.c.cmbFmNumber.setItems(MainForm.instance.fmNumbers);
      this.c.cmbFmNumber.selectedIndex = 0;
      await this.loadSettings();
    });
  }
  private async loadSettings() {
    const c = this.c;
    c.cmbFmNumber.selectedIndex = 0;
    for (const k of [c.cmbVatGoods, c.cmbVatService, c.cmbStGoods, c.cmbStService]) k.selectedIndex = -1;
    const fmNumber = c.cmbFmNumber.selectedItem == null ? "" : String(c.cmbFmNumber.selectedItem);
    if (!fmNumber) return;
    let response = await makeRequest(fiscalRoutes.config.getOverrideTaxRates, { fmNumber });
    c.chkOverrideTaxes.checked = false;
    if (response != null && Array.isArray(response.taxRates)) {
      const taxRates = response.taxRates as J[];
      if (taxRates.length > 0) c.chkOverrideTaxes.checked = true;
      for (const rate of taxRates) {
        const type = rate.type == null ? null : String(rate.type);
        const code = rate.code == null ? null : Math.trunc(Number(rate.code));
        const calcType = rate.calcType == null ? null : Math.trunc(Number(rate.calcType));
        if (type === "VAT") selectCode(calcType === 0 ? c.cmbVatGoods : c.cmbVatService, code);
        else if (type === "ST") selectCode(calcType === 0 ? c.cmbStGoods : c.cmbStService, code);
      }
    }
    response = await makeRequest(fiscalRoutes.config.getOverrideSettings, { fmNumber });
    if (response != null) {
      const settings = getObject(response, "settings")!;
      if (has(settings, "useLastOperationState")) c.chkUseLastOperationState.checked = getBool(settings, "useLastOperationState");
    }
  }
  protected handlers() {
    return {
      btnRefresh_Click: () => this.loadSettings(),
      btnSave_Click: async () => {
        const c = this.c;
        const rates: J[] = [];
        if (c.chkOverrideTaxes.checked) {
          if (c.cmbStGoods.selectedIndex >= 0) rates.push({ calcType: 0, code: codeOf(c.cmbStGoods), type: "ST" });
          if (c.cmbVatGoods.selectedIndex >= 0) rates.push({ calcType: 0, code: codeOf(c.cmbVatGoods), type: "VAT" });
          if (c.cmbStService.selectedIndex >= 0) rates.push({ calcType: 1, code: codeOf(c.cmbStService), type: "ST" });
          if (c.cmbVatService.selectedIndex >= 0) rates.push({ calcType: 1, code: codeOf(c.cmbVatService), type: "VAT" });
        }
        const fmNumber = c.cmbFmNumber.selectedItem == null ? null : String(c.cmbFmNumber.selectedItem);
        await makeRequest(fiscalRoutes.config.setOverrideTaxRates, { fmNumber, taxRates: rates });
        await makeRequest(fiscalRoutes.config.setOverrideSettings, { fmNumber, settings: { useLastOperationState: c.chkUseLastOperationState.checked } });
      },
    };
  }
}
