import spec from "@/gen/RegistrationStep2Dialog.json";
import type { Ctl, FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import type { J } from "@/lib/json";
import { showError } from "@/ui/window";
import { MainForm, isWindowsOrLinux } from "../MainForm";

const latLonRegex = /^-?(([0-9]|[1-8][0-9])([.][0-9]*)?|90([.]0*))$/;
type Kv = { Key: number; Value: string };
const kv = (arr: unknown, key: string): Kv[] => ((arr ?? []) as J[]).map((t) => ({ Key: Math.trunc(Number(t[key])), Value: String(t.name) }));
const checkedKeys = (c: Ctl) => c.checkedIndices.map((i) => (c.items[i] as Kv).Key);
const selectByKey = (c: Ctl, key: number) => { c.selectedIndex = (c.items as Kv[]).findIndex((i) => i.Key === key); };

export class RegistrationStep2Dialog extends WinDialog {
  private regNumber: string | null = null;
  constructor(username: string, password: string, platform: string, data: J, regData: J | null) {
    super(spec as unknown as FormSpec);
    const c = this.c;
    c.txtUsername.text = username;
    c.txtPassword.text = password;
    c.txtSerialNumber.text = MainForm.instance.deviceSerialNumber;
    c.lstTaxSystems.setItems(kv(data.taxSystems, "bitNumber"));
    c.lstCalcTypes.setItems(kv(data.calcItems, "bitNumber"));
    for (const [ctl, key] of [[c.cmbTaxDepartment, "taxDepartments"], [c.cmBusinessType, "businessTypes"], [c.cmbServiceType, "serviceTypes"]] as const) {
      const list = kv(data[key], "code");
      ctl.setItems(list);
      if (list.length) ctl.selectedIndex = 0; // DataSource выбирает первый элемент
    }
    if (regData != null) {
      this.regNumber = String(regData.registrationNumber);
      c.lstUpdateReasons.setItems(kv(data.reregistrationReasons, "bitNumber"));
      try {
        c.txtSerialNumber.text = String(regData.serialNumber);
        c.txtCashierName.text = String(regData.cashierName);
        try {
          const a = regData.addressData as J;
          c.txtPostalCode.text = String(a.postalCode);
          c.txtAdministrativeArea1.text = String(a.administrativeArea1);
          c.txtAdministrativeArea2.text = String(a.administrativeArea2);
          c.txtRoute.text = String(a.route);
          c.txtStreetNumber.text = String(a.streetNumber);
          c.txtLocality.text = String(a.locality);
          const arr = String(a.location).split(",");
          c.txtLatitude.text = arr.length !== 0 ? arr[0] : "";
          c.txtLongitude.text = arr.length > 1 ? arr[1] : "";
        } catch (e) { console.log(e); }
        c.txtPlace.text = String(regData.place);
        selectByKey(c.cmBusinessType, Math.trunc(Number(regData.businessType)));
        selectByKey(c.cmbServiceType, Math.trunc(Number(regData.serviceType)));
        selectByKey(c.cmbTaxDepartment, Math.trunc(Number(regData.taxDepartment)));
        let source = (regData.taxSystems as unknown[]).map((v) => Math.trunc(Number(v)));
        (c.lstTaxSystems.items as Kv[]).forEach((it, i) => { if (source.includes(it.Key)) c.lstTaxSystems.setItemChecked(i, true); });
        c.chkVat.checked = !!regData.vatFlag;
        source = (regData.calcTypes as unknown[]).map((v) => Math.trunc(Number(v)));
        (c.lstCalcTypes.items as Kv[]).forEach((it, i) => { if (source.includes(it.Key)) c.lstCalcTypes.setItemChecked(i, true); });
      } catch (e) { console.log(e); }
      c.cmbSmartCardReader.visible = false;
      c.lblSmartCardReader.visible = false;
      if ("branding" in regData) c.cmbBranding.selectedItem = regData.branding == null ? null : String(regData.branding);
    } else {
      if (!isWindowsOrLinux(platform)) { c.cmbSmartCardReader.visible = false; c.lblSmartCardReader.visible = false; }
      c.lstUpdateReasons.visible = false;
      c.lblUpdateReasons.visible = false;
    }
    if (MainForm.instance.coreMode !== "SMART_CARD") c.pnlSmartCard.visible = false;
    if (c.cmbBranding.selectedIndex < 0) c.cmbBranding.selectedIndex = 0;
  }

  async onLoad() {
    this.c.txtSerialNumber.focus();
    this.validateFields();
    if (!this.c.pnlSmartCard.visible || !this.c.cmbSmartCardReader.visible) return;
    const data = await MainForm.loadSmartCardsData(null, this.regNumber);
    if (data) {
      this.c.cmbSmartCardReader.setItems(data[0]);
      if (data[1] != null) this.c.cmbSmartCardReader.selectedItem = data[1];
    }
  }

  private validateFields(): boolean {
    const c = this.c;
    for (const s of this.f.spec.controls) if (s.type === "TextBox") c[s.name].text = c[s.name].text.trim();
    c.txtLatitude.text = c.txtLatitude.text.replaceAll(",", ".");
    c.txtLongitude.text = c.txtLongitude.text.replaceAll(",", ".");
    for (const k of Object.values(c)) k.error = "";
    let result = true;
    const req = (ctl: Ctl, msg: string) => { if (!ctl.text) { ctl.error = msg; result = false; return false; } return true; };
    req(c.txtUsername, "Логин не может быть пустым");
    req(c.txtPassword, "Пароль не может быть пустым");
    if (req(c.txtSerialNumber, "Серийный номер не может быть пустым") && c.txtSerialNumber.text.length > 20)
      c.txtSerialNumber.error = "Серийный номер не может быть больше 20 символов";
    req(c.txtCashierName, "Имя кассира не может быть пустым");
    req(c.txtPostalCode, "Почтовый индекс не может быть пустым");
    req(c.txtAdministrativeArea1, "Город не может быть пустым");
    req(c.txtRoute, "Улица не может быть пустой");
    req(c.txtStreetNumber, "Номер дома не может быть пустым");
    if (req(c.txtLatitude, "Широта не может быть пустой") && !latLonRegex.test(c.txtLatitude.text)) c.txtLatitude.error = "Широта должна содержать координату";
    if (req(c.txtLongitude, "Долгота не может быть пустой") && !latLonRegex.test(c.txtLongitude.text)) c.txtLongitude.error = "Долгота должна содержать координату";
    req(c.txtPlace, "Место установки кассы не может быть пустым");
    const sel = (ctl: Ctl, msg: string) => { if (ctl.selectedIndex < 0) { ctl.error = msg; result = false; } };
    sel(c.cmbTaxDepartment, "Выберите УГНС");
    sel(c.cmBusinessType, "Выберите тип предприятия");
    sel(c.cmbServiceType, "Выберите тип оказываемых услуг");
    if (c.lstTaxSystems.checkedIndices.length === 0) { c.lstTaxSystems.error = "Выберите хотя бы одну систему налогообложения"; result = false; }
    if (c.lstCalcTypes.checkedIndices.length === 0) { c.lstCalcTypes.error = "Выберите хотя бы один предмет расчёта"; result = false; }
    if (c.lstUpdateReasons.visible && c.lstUpdateReasons.checkedIndices.length === 0) { c.lstUpdateReasons.error = "Выберите причины перерегистрации"; result = false; }
    if (c.pnlSmartCard.visible) {
      if (c.cmbSmartCardReader.visible) sel(c.cmbSmartCardReader, "Выберите смарт-карту");
      req(c.txtPinCode, "Пин-код не может быть пустым");
      req(c.txtCvc, "CVC не может быть пустым");
    }
    return result;
  }

  protected handlers() {
    return {
      textBox_Leave: () => this.validateFields(),
      comboBox_SelectedIndexChanged: () => this.validateFields(),
      lstCheckboxes_SelectedIndexChanged: () => this.validateFields(),
      "lstTaxSystems.ItemCheck": () => this.validateFields(),
      "lstCalcTypes.ItemCheck": () => this.validateFields(),
      "lstUpdateReasons.ItemCheck": () => this.validateFields(),
      "btnOk.Click": async () => {
        const c = this.c;
        try {
          if (!this.validateFields()) return;
          const param: J = {
            registrationNumber: this.regNumber,
            username: c.txtUsername.text, password: c.txtPassword.text, serialNumber: c.txtSerialNumber.text,
            cashierName: c.txtCashierName.text, postalCode: c.txtPostalCode.text,
            administrativeArea1: c.txtAdministrativeArea1.text, administrativeArea2: c.txtAdministrativeArea2.text,
            route: c.txtRoute.text, streetNumber: c.txtStreetNumber.text, locality: c.txtLocality.text,
            location: c.txtLatitude.text + "," + c.txtLongitude.text,
            place: c.txtPlace.text,
            taxSystems: checkedKeys(c.lstTaxSystems),
            vatFlag: c.chkVat.checked,
            businessType: (c.cmBusinessType.selectedItem as Kv).Key,
            serviceType: (c.cmbServiceType.selectedItem as Kv).Key,
            taxDepartment: (c.cmbTaxDepartment.selectedItem as Kv).Key,
            operationTypes: checkedKeys(c.lstCalcTypes),
          };
          if (c.lstUpdateReasons.visible) param.updateReasons = checkedKeys(c.lstUpdateReasons);
          if (c.pnlSmartCard.visible) {
            if (c.cmbSmartCardReader.visible) {
              const { fmNumber, cardReaderName } = MainForm.parseSmartCardData(c.cmbSmartCardReader.text);
              param.fmNumber = fmNumber;
              param.smartCardReaderName = cardReaderName;
            }
            param.cardPinCode = c.txtPinCode.text;
            param.cardCVC = c.txtCvc.text;
          }
          if (c.cmbBranding.selectedIndex > 0) param.branding = c.cmbBranding.text;
          if (await makeRequest(fiscalRoutes.commons.register, param, { doNotUseFmNumber: true }) != null) {
            this.close(true);
            await MainForm.instance.loadRegistrations();
          }
        } catch (e) { await showError(e); }
      },
      "btnCancel.Click": () => this.close(null),
    };
  }
}
