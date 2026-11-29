import spec from "@/gen/SelectPrinterFontsDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { getArray, getDecimal, getString, has, type J } from "@/lib/json";
import { MainForm } from "../MainForm";

export class SelectPrinterFontsDialog extends WinDialog {
  constructor(printerData: J, private currentPrinterConfig: J | null) {
    super(spec as unknown as FormSpec);
    const cfg = currentPrinterConfig ?? {};
    const fonts = getArray(printerData, "fonts").filter((t) => t && typeof t === "object").map((t: J) => getString(t, "name"));
    this.c.cmbFontFace.setItems(fonts);
    if (fonts.length) this.c.cmbFontFace.selectedIndex = 0;
    const value = has(printerData, "defaultFontSize") ? getDecimal(printerData, "defaultFontSize") : 7;
    this.c.cmbFontFace.selectedItem = has(cfg, "graphicFontFace") ? getString(cfg, "graphicFontFace") : "Arial";
    this.c.nmbFontSize.value = has(cfg, "graphicFontSize") ? Number(cfg.graphicFontSize) : value;
    if (has(cfg, "graphicLineSpacing")) this.c.nmbLineSpacing.value = Number(cfg.graphicLineSpacing);
  }
  private updateSample() {
    if (this.c.cmbFontFace.selectedIndex >= 0)
      this.c.lblSample.style = { fontFamily: `"${String(this.c.cmbFontFace.selectedItem)}"`, fontSize: `${this.c.nmbFontSize.value}pt` };
  }
  onLoad() { this.updateSample(); }
  protected handlers() {
    return {
      "btnOk.Click": async () => {
        if (this.c.cmbFontFace.selectedIndex >= 0 && this.currentPrinterConfig) {
          this.currentPrinterConfig.graphicFontFace = String(this.c.cmbFontFace.selectedItem);
          this.currentPrinterConfig.graphicFontSize = this.c.nmbFontSize.value;
          this.currentPrinterConfig.graphicLineSpacing = this.c.nmbLineSpacing.value;
          if (await MainForm.instance.savePrinterSettings()) this.close(true);
        }
      },
      "cmbFontFace.SelectedIndexChanged": () => this.updateSample(),
      "nmbFontSize.ValueChanged": () => this.updateSample(),
      "btnCancel.Click": () => this.close(null),
    };
  }
}
