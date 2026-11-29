import spec from "@/gen/AddIntegrationDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";

export class AddIntegrationDialog extends WinDialog {
  integrationName = "";
  integrationType = "";
  constructor(platform: string) {
    super(spec as unknown as FormSpec);
    this.c.cmbIntegrationType.setItems(platform.toLowerCase() === "android" ? ["Goodoo", "SNKTerminal", "Moy_Sklad"] : ["R-Keeper", "Goodoo", "Moy_Sklad"]);
  }
  onLoad() { this.c.cmbIntegrationType.focus(); }
  protected handlers() {
    return {
      CmbIntegrationTypeSelectedIndexChanged: () => {
        if (!this.c.txtName.text && this.c.cmbIntegrationType.selectedIndex >= 0) this.c.txtName.text = this.c.cmbIntegrationType.text;
      },
      btnCancel_Click: () => this.close(null),
      btnOk_Click: () => {
        if (this.c.cmbIntegrationType.selectedIndex >= 0) {
          this.integrationType = this.c.cmbIntegrationType.text;
          this.integrationName = this.c.txtName.text.trim();
          if (this.integrationName) this.close(true);
        }
      },
    };
  }
}
