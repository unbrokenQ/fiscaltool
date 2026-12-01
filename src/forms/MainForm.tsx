import * as React from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import rawSpec from "@/gen/MainForm.json";
import { FormBody, FormModel, display, type FormSpec, type Handlers, type Spec } from "@/ui/form";
import { RequestHelper, fiscalRoutes, makeRequest, type FiscalRoute } from "@/lib/api";
import { getArray, getBool, getDecimal, getInt, getObject, getString, has, parseTime, stripStatus, timeToString, toJsonText, dateToStringShort, valueBool, type J } from "@/lib/json";
import { invokeCmd, isTauri } from "@/lib/native";
import { askYesNo, messageBox, showError, showInfo } from "@/ui/window";
import type { CoreInfo } from "./ConnectForm";
import { type IPrinterControl, createPrinterControl } from "@/controls/printers";
import { PaymentSystem } from "@/controls/payments/PaymentSystem";
import { PasswordDialog } from "./dialogs/PasswordDialog";
import { ServiceMenuDialog, ServiceMenuDialog2 } from "./dialogs/ServiceMenu";
import { CloseShiftDialog } from "./dialogs/CloseShiftDialog";
import { RegistrationEsepDialog } from "./dialogs/RegistrationEsepDialog";
import { RegistrationStep1Dialog } from "./dialogs/RegistrationStep1Dialog";
import { ActivationCodeDialog } from "./dialogs/ActivationCodeDialog";
import { UpdateRESTDataDialog } from "./dialogs/UpdateRESTDataDialog";
import { CloseFNDialog } from "./dialogs/CloseFNDialog";
import { EditSectionCounterDialog } from "./dialogs/EditSectionCounterDialog";
import { EditLogoDialog } from "./dialogs/EditLogoDialog";
import { SelectPrinterFontsDialog } from "./dialogs/SelectPrinterFontsDialog";
import { TemplateEditorDialog } from "./dialogs/TemplateEditorDialog";
import { IntegrationsEditorDialog } from "./dialogs/IntegrationsEditorDialog";
import { AddPaymentSystemDialog } from "./dialogs/AddPaymentSystemDialog";
import { saveTextFile } from "@/lib/files";
import { at } from "@/ui/kit";

const spec = rawSpec as unknown as FormSpec;
const tabControl = spec.controls.find((c) => c.type === "TabControl")!;
const tabList = spec.controls.find((control) => control.name === "lstTabs")!;
const TAB_X = tabControl.x + 4, TAB_Y = tabControl.y + 5;

export const isWindowsOrLinux = (p: string) => p === "windows" || p === "linux";

export class TaxRate {
  code: number; rate: number;
  constructor(item: J) { this.code = getInt(item, "code"); this.rate = getDecimal(item, "rate"); }
  get name() { return `${this.rate}%`; }
  toString() { return this.name; }
}

type Kv<K, V> = { Key: K; Value: V };

let instance: MainForm | null = null;
/** JToken.Parent.Parent: registrationData → элемент registrations[]. */
export const registrationParent = new WeakMap<J, J>();

export class MainForm {
  static get instance() { return instance!; }
  readonly f = new FormModel(spec);
  readonly c = this.f.c;
  /** TabPages после удаления недоступных (порядок оригинала). */
  pages: Spec[] = [...tabControl.children!];
  selectedTab = "tabService";

  private networkProfiles: J = {};
  private openedTabs = new Set<string>();
  private paymentSystems: PaymentSystem[] = [];
  private printerPanel: IPrinterControl | null = null;
  private currentPaymentSystem: PaymentSystem | null = null;
  private sectionCounters: J[] = [];
  private _fmNumbers: string[] = [];
  private vatRates: TaxRate[] | null = null;
  private stRates: TaxRate[] | null = null;
  private paymentTypes: Map<number, string> | null = null;
  private printerResponse: J | null = null;
  private printers: J[] = [];
  private currentPrinterData: J | null = null;
  private currentPrinterConfig: J | null = null;
  private networkConfig: J | null = null;
  private registrations: J[] = [];
  coreMode = "";
  deviceSerialNumber = "";
  platform = "windows";
  private serviceCounter = 0;
  private serviceCounter2 = 0;
  private ignoreNextPaymentSystemChange = false;
  private blankMode = false;
  private esepMode = false;

  constructor(private info: CoreInfo, private restart: () => void) {
    instance = this;
    this.f.handlers = this.handlers();
    this.f.menus.btnRestartService = [{ label: "Полная перезагрузка", onSelect: () => this.mnuRestartHard_Click() }];
    RequestHelper.setFmNumberProvider(() => this.fmNumber);
  }

  get fmNumbers() { return this._fmNumbers; }
  /** MainForm.FmNumber: выбранный на вкладке «Сервис» ФМ, "" — по умолчанию. */
  get fmNumber() { return this.c.cmbFmNumber.selectedIndex === 0 ? "" : this.c.cmbFmNumber.text; }
  private get printerFm() { return this.c.cmbPrinterFmNumber.selectedIndex === 0 ? "" : this.c.cmbPrinterFmNumber.text; }

  async getVatRates() { if (this.vatRates == null) await this.loadTaxRates(); return this.vatRates; }
  async getStRates() { if (this.stRates == null) await this.loadTaxRates(); return this.stRates; }

  private handlers(): Handlers {
    const h: Handlers = {
      "lstTabs.SelectedIndexChanged": () => this.selectTab(this.pages[this.c.lstTabs.selectedIndex]?.name),
      "btnChangeCore.Click": () => this.restart(),
      // Сервис
      "btnRestartService.Click": () => this.btnRestartService_Click(),
      "btnRefreshFM.Click": () => this.loadCoreInfo(),
      "btnGetServiceInfo.Click": () => this.showStatus(fiscalRoutes.config.getCoreInfo),
      "btnGetServiceInfo.MouseDown": () => this.serviceMenu(1),
      "btnGetServiceInfo.MouseLeave": () => { this.serviceCounter = 0; },
      "btnReceiveRegistrationStatus.Click": () => this.showStatus(fiscalRoutes.commons.getRegistrationStatus),
      "btnCheckLicense.Click": () => this.showStatus(fiscalRoutes.commons.getLicenseStatus),
      "btnGetNetworkInfo.Click": () => this.btnGetNetworkInfo_Click(),
      "btnSetOFDServer.Click": () => this.btnSetOFDServer_Click(),
      "btnGetShiftState.Click": () => this.showStatus(fiscalRoutes.shifts.getDayState),
      "btnGetShiftState.MouseDown": () => this.serviceMenu(2),
      "btnGetShiftState.MouseLeave": () => { this.serviceCounter2 = 0; },
      "btnCloseShift.Click": () => new CloseShiftDialog(this.fmNumber ?? "", this.c.cmbFmNumber.text).showDialog(),
      // Регистрации
      "grdRegistrations.SelectionChanged": () => {
        if (this.c.grdRegistrations.selectedIndex >= 0) {
          this.c.btnReregister.enabled = true; this.c.btnCloseFN.enabled = true; this.c.btnUpdateRestData.enabled = true;
        }
      },
      "btnRefreshRegistrations.Click": () => this.loadRegistrations(),
      "btnRegister.Click": () => this.coreMode.toUpperCase() === "ESEP"
        ? new RegistrationEsepDialog(null, this.platform).showDialog()
        : new RegistrationStep1Dialog(null, this.platform).showDialog(),
      "btnReregister.Click": () => {
        const regData = this.c.grdRegistrations.selectedRow!.tag as J;
        return this.coreMode.toUpperCase() === "ESEP"
          ? new RegistrationEsepDialog(regData, this.platform).showDialog()
          : new RegistrationStep1Dialog(regData, this.platform).showDialog();
      },
      "btnRegisterViaCode.Click": async () => {
        const dialog = new ActivationCodeDialog();
        if (await dialog.showDialog() && await makeRequest(fiscalRoutes.commons.register, { activationCode: dialog.code }) != null) await this.loadRegistrations();
      },
      "btnUpdateRestData.Click": () => new UpdateRESTDataDialog(this.c.grdRegistrations.selectedRow!.tag as J).showDialog(),
      "btnCloseFN.Click": () => new CloseFNDialog(this.c.grdRegistrations.selectedRow!.tag as J).showDialog(),
      // Принтер
      "btnTestPrint.Click": () => makeRequest(fiscalRoutes.commons.selfTest, { fmNumber: this.printerFm, printTestQR: true }),
      "btnSetPrinter.Click": () => this.savePrinterSettings(),
      "btnResetPrinter.Click": () => this.loadPrinters(),
      "cmbPrinterClass.SelectedIndexChanged": () => this.cmbPrinterClass_SelectedIndexChanged(),
      "cmbBillTemplate.SelectedIndexChanged": () => this.cmbPrinterClass_SelectedIndexChanged(),
      "cmbPrinterFmNumber.SelectedIndexChanged": async () => { if (this.selectedTab === "tabPrinterSettings") await this.loadPrinters(); },
      "btnEditLogo.Click": () => this.btnEditLogo_Click(),
      "btnPrinterFont.Click": () => this.btnPrinterFont_Click(),
      "btnPrinterTemplates.Click": () => new TemplateEditorDialog().showDialog(),
      "btnRestartPrintQueue.Click": async () => {
        if (await makeRequest(fiscalRoutes.config.enablePrinterQueue, { fmNumber: this.printerFm }) != null) await showInfo("Очередь печати включена.");
      },
      "btnClearPrintQueue.Click": async () => {
        if (await askYesNo("Вы точно хотите очистить очередь печати?")) {
          if (await makeRequest(fiscalRoutes.config.clearPrinterQueue, { fmNumber: this.printerFm }) != null) {
            await this.loadPrinters();
            await showInfo("Очередь печати очищена.");
          }
        }
      },
      // Смарт-карта
      "cmbSmartCardFmNumber.SelectedIndexChanged": async () => { if (this.selectedTab === "tabSmartCard") await this.loadSmartCards(); },
      "btnSetSmartCard.Click": () => this.btnSetSmartCard_Click(),
      "btnResetSmartCard.Click": () => this.loadSmartCards(),
      "btnGetExternalSmartCards.Click": () => this.loadExternalSmartCardReaders(),
      "btnSaveExternalSmartCards.Click": () => this.btnSaveExternalSmartCards_Click(),
      // Отчёты
      "btnPrintXReport.Click": () => makeRequest(fiscalRoutes.shifts.printXReport, null),
      "btnPrintLastDocument.Click": () => makeRequest(fiscalRoutes.commons.printLastDocument, null),
      "btnPrintLastZReport.Click": () => makeRequest(fiscalRoutes.commons.printLastZReport, null),
      "btnPrintTotalsReport.Click": () => makeRequest(fiscalRoutes.commons.printTotalsReport, null),
      "btnPrintShiftTotalsReport.Click": () => {
        const to = new Date(this.c.dtReportsTo.date + "T00:00:00"); to.setDate(to.getDate() + 1);
        return makeRequest(fiscalRoutes.commons.printShiftTotalReport, {
          from: dateToStringShort(new Date(this.c.dtReportsFrom.date + "T00:00:00")),
          to: dateToStringShort(to),
        });
      },
      // Счётчики
      "btnRefreshSectionCounters.Click": () => this.loadSectionCounters(),
      "cmbSectionCountersFmNumber.SelectedIndexChanged": async () => { if (this.selectedTab === "tabSectionCounters") await this.loadSectionCounters(); },
      "btnAddSectionCounter.Click": async () => {
        if (this.paymentTypes == null) await this.loadSectionCounters();
        if (this.paymentTypes != null)
          await new EditSectionCounterDialog(this.c.cmbSectionCountersFmNumber.text, null, this.paymentTypes, this.sectionCounters).showDialog();
      },
      "btnEditSectionCounter.Click": () => new EditSectionCounterDialog(this.c.cmbSectionCountersFmNumber.text,
        this.c.grdSectionCounters.selectedRow!.tag as J, this.paymentTypes!, this.sectionCounters).showDialog(),
      "btnDeleteSectionCounter.Click": async () => {
        if (await askYesNo("Точно ли хотите удалить счётчик? Операция необратима.") && await makeRequest(fiscalRoutes.config.deleteSectionCounter, {
          fmNumber: this.c.cmbSectionCountersFmNumber.text,
          id: (this.c.grdSectionCounters.selectedRow!.tag as J).id,
        }) != null) await this.loadSectionCounters();
      },
      "grdSectionCounters.SelectionChanged": () => {
        if (this.c.grdSectionCounters.selectedIndex >= 0) { this.c.btnEditSectionCounter.enabled = true; this.c.btnDeleteSectionCounter.enabled = true; }
      },
      // Настройки ядра (Windows)
      "btnResetWindowsCoreSettings.Click": () => this.loadWindowsCoreSettings(),
      "btnSetWindowsCoreSettings.Click": () => this.btnSetWindowsCoreSettings_Click(),
      "btnSynchronizeNTP.Click": async () => {
        try {
          const response = await makeRequest(fiscalRoutes.config.synchronizeTime, null);
          if (response != null) await showInfo(`Время ядра синхронизировано в ${getString(response, "dateTime")} (сервис ${getString(response, "service")}).`);
        } catch (e) { await showError(e); }
      },
      // Настройки модуля
      "btnResetWindowsModuleSettings.Click": () => this.loadWindowsModuleSettings(),
      "btnSetWindowsModuleSettings.Click": () => this.btnSetWindowsModuleSettings_Click(),
      "btnIntegrationsConfig.Click": () => new IntegrationsEditorDialog().showDialog(),
      "btnAndroidIntegrationsConfig.Click": () => new IntegrationsEditorDialog().showDialog(),
      "btnResetAndroidModuleSettings.Click": () => this.loadAndroidModuleSettings(),
      "btnSetAndroidModuleSettings.Click": () => this.btnSetAndroidModuleSettings_Click(),
      // Платёжные системы
      "btnLoadPaymentSystems.Click": () => this.loadPaymentSettings(),
      "btnAddPaymentSystem.Click": () => this.btnAddPaymentSystem_Click(),
      "btnDeletePaymentSystem.Click": () => this.btnDeletePaymentSystem_Click(),
      "btnExportPaymentSystems.Click": () => this.btnExportPaymentSystems_Click(),
      "btnSetPaymentSystems.Click": () => this.savePaymentSettings(),
      "lstPaymentSystems.SelectedIndexChanged": () => this.refreshPaymentSystem(),
      "btnClearPaymentSystemTransactions.Click": async () => {
        const id = this.currentPaymentSystem?.id;
        if (id != null && await askYesNo(`Вы точно хотите очистить очередь транзакций для ${id}?`)
          && await makeRequest(fiscalRoutes.config.clearPaymentTransactions, { paymentSystemId: id }) != null) await showInfo("Очередь транзакций очищена.");
      },
      // Настройки сервиса
      "btnResetWindowsServiceSettings.Click": () => this.loadWindowsServiceSettings(),
      "btnSetWindowsServiceSettings.Click": () => this.btnSetWindowsServiceSettings_Click(),
      "btnCheckWindowsForUpdates.Click": () => this.btnCheckWindowsForUpdates_Click(),
      "btnCreateBackup.Click": async () => {
        const backupData = await makeRequest(fiscalRoutes.config.createBackup, { fmNumber: this.fmNumber });
        if (backupData != null) await showInfo("Бэкап создан, UUID " + getString(backupData, "uuid"));
      },
      "btnAndroidCreateBackup.Click": async () => {
        const backupData = await makeRequest(fiscalRoutes.config.createBackup, null);
        if (backupData != null) await showInfo("Бэкап создан, UUID " + getString(backupData, "uuid"));
      },
      "btnResetAndroidServiceSettings.Click": () => this.loadAndroidServiceSettings(),
      "btnSetAndroidServiceSettings.Click": () => this.btnSetAndroidServiceSettings_Click(),
      // OPOS
      "btnRefreshOPOSDriver.Click": () => this.loadOPOSSettings(),
      "btnOPOSSetCurrentURL.Click": () => { if (RequestHelper.serverUrl) this.c.txtOPOSServiceURL.text = RequestHelper.serverUrl; },
      "btnOPOSSetCurrentFmNumber.Click": async () => {
        const response = await makeRequest(fiscalRoutes.commons.getRegistrationStatus, null);
        if (response != null) this.c.txtOPOSFmNumber.text = getString(response, "fmNumber");
      },
      "btnSetupOPOSDriver.Click": () => this.btnSetupOPOSDriver_Click(),
    };
    return h;
  }

  /* ------------------------------------------------ Load ------------------------------------------------ */

  async load() {
    const form = this.info;
    this.c.lblStatus.text = `${form.coreMode} ядро на ${RequestHelper.serverUrl.replace("http://", "")}`;
    this.deviceSerialNumber = form.serialNumber;
    this.coreMode = form.coreMode;
    this.platform = form.platform;
    try { this.networkProfiles = JSON.parse(isTauri ? await invokeCmd<string>("read_network_profiles") : "{}"); }
    catch (e) { console.error(e); }

    const remove = (name: string) => { this.pages = this.pages.filter((p) => p.name !== name); };
    const oposRegistered = isTauri ? await invokeCmd<boolean>("opos_is_registered").catch(() => false) : false;
    if (!oposRegistered || !isWindowsOrLinux(this.platform)) remove("tabOPOSSettings");
    if (form.coreMode === "SMART_CARD") { if (!isWindowsOrLinux(form.platform)) remove("tabSmartCard"); }
    else remove("tabSmartCard");
    remove("tabAndroidCoreSettings");
    if (!isWindowsOrLinux(form.platform)) {
      remove("tabWindowsCoreSettings"); remove("tabWindowsModuleSettings"); remove("tabWindowsServiceSettings"); remove("tabUsers");
    } else {
      remove("tabAndroidServiceSettings"); remove("tabAndroidModuleSettings"); remove("tabUsers");
    }
    this.f.changed();
    await this.loadCoreInfo();
    const ofd: Kv<string, J>[] = [];
    if (has(this.networkProfiles, this.coreMode)) {
      for (const [Key, Value] of Object.entries(this.networkProfiles[this.coreMode] as J)) ofd.push({ Key, Value });
    }
    this.c.cmbOFDServer.setItems(ofd.map((o) => ({ ...o, label: o.Key })));
    this.c.lstTabs.setItems(this.pages.map((p) => p.text ?? ""));
    this.c.lstTabs.selectedIndex = 0;
    await this.loadNetworkConfig();
  }

  private async selectTab(name: string | undefined) {
    if (!name || name === this.selectedTab) return;
    this.selectedTab = name;
    this.f.changed();
    const isEsep = this.coreMode === "ESEP" || this.c.chkEnableEsepCore.checked;
    if (name === "tabService") this.c.btnCheckLicense.visible = !isEsep;
    if (this.openedTabs.has(name)) return;
    this.openedTabs.add(name);
    switch (name) {
      case "tabSmartCard": await this.loadSmartCards(); await this.loadExternalSmartCardReaders(); break;
      case "tabRegistrations": await this.loadRegistrations(); break;
      case "tabSectionCounters": await this.loadSectionCounters(); break;
      case "tabWindowsCoreSettings": await this.loadWindowsCoreSettings(); break;
      case "tabWindowsModuleSettings": await this.loadWindowsModuleSettings(); break;
      case "tabAndroidModuleSettings": await this.loadAndroidModuleSettings(); break;
      case "tabWindowsServiceSettings": await this.loadWindowsServiceSettings(); break;
      case "tabAndroidServiceSettings": await this.loadAndroidServiceSettings(); break;
      case "tabPrinterSettings": await this.loadPrinters(); break;
      case "tabOPOSSettings": await this.loadOPOSSettings(); break;
      case "tabPaymentSystems": await this.loadPaymentSettings(); break;
    }
  }

  /* ------------------------------------------------ Сервис ------------------------------------------------ */

  private async btnRestartService_Click() {
    if (await makeRequest(fiscalRoutes.commons.restart, null, { doNotUseFmNumber: true }) != null) await showInfo("Сервис перезагружен.");
  }
  private async mnuRestartHard_Click() {
    if (await makeRequest(fiscalRoutes.commons.restart, { hard: true }, { doNotUseFmNumber: true }) != null) await showInfo("Сервис перезагружен.");
  }
  private async showStatus(command: FiscalRoute) {
    const response = await makeRequest(command, null);
    if (response != null) this.c.txtStatus.text = toJsonText(stripStatus(response));
  }
  private async btnGetNetworkInfo_Click() {
    await this.loadNetworkConfig();
    if (this.networkConfig != null) this.c.txtStatus.text = toJsonText(this.networkConfig);
  }
  private async loadNetworkConfig() {
    let response = await makeRequest(fiscalRoutes.commons.getNetworkConfig, null);
    if (response == null) return;
    response = stripStatus(response);
    this.c.cmbOFDServer.selectedIndex = -1;
    const items = this.c.cmbOFDServer.items as Kv<string, J>[];
    for (let i = 0; i < items.length; i++) {
      let isMatch = true;
      for (const [k, v] of Object.entries(items[i].Value)) {
        if (has(response, k) && String(response[k]) !== String(v)) isMatch = false;
      }
      if (isMatch) this.c.cmbOFDServer.selectedIndex = i;
    }
    this.networkConfig = response;
  }
  private async btnSetOFDServer_Click() {
    if (this.c.cmbOFDServer.selectedIndex < 0) return;
    try {
      if (await makeRequest(fiscalRoutes.commons.setNetworkConfig, (this.c.cmbOFDServer.selectedItem as Kv<string, J>).Value) != null)
        await showInfo("Настройки ОФД установлены.");
    } catch (e) { await showError(e); }
  }

  /** Скрытое сервисное меню: 4-й клик по кнопке → пароль → config/authService/ (без встроенных паролей). */
  private async serviceMenu(which: 1 | 2) {
    const counter = which === 1 ? this.serviceCounter : this.serviceCounter2;
    if (counter < 3) {
      if (which === 1) this.serviceCounter++; else this.serviceCounter2++;
      return;
    }
    if (which === 1) this.serviceCounter = 0; else this.serviceCounter2 = 0;
    const dialog = new PasswordDialog();
    if (!await dialog.showDialog()) return;
    const password = dialog.password.trim();
    try {
      const auth = await makeRequest(fiscalRoutes.config.authService, { password }, { throwError: true });
      RequestHelper.setAuthToken(getString(auth!, "token"));
      await (which === 1 ? new ServiceMenuDialog() : new ServiceMenuDialog2()).showDialog();
    } catch { /* неверный пароль / ядро без config/authService — меню не открывается */ }
  }

  /* --------------------------------------------- LoadCoreInfo --------------------------------------------- */

  async loadCoreInfo() {
    const coreResponse = await makeRequest(fiscalRoutes.config.getCoreInfo, null);
    if (coreResponse == null) return;
    const fms = (coreResponse.fmNumbers as unknown[] ?? []).map(String).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    this._fmNumbers = fms;

    let fm = this.fmNumber;
    this.c.cmbFmNumber.setItems(["(По умолчанию)", ...fms]);
    this.c.cmbFmNumber.selectedIndex = 0;
    if (fm && fms.includes(fm)) this.c.cmbFmNumber.selectedItem = fm;
    else if (this.c.cmbFmNumber.items.length === 2) this.c.cmbFmNumber.selectedIndex = 1;

    fm = this.printerFm;
    this.c.cmbPrinterFmNumber.setItems(["(По умолчанию)", ...fms]);
    this.c.cmbPrinterFmNumber.selectedIndex = 0;
    if (fm && fms.includes(fm)) this.c.cmbPrinterFmNumber.selectedItem = fm;

    fm = this.c.cmbSmartCardFmNumber.text;
    this.c.cmbSmartCardFmNumber.setItems(fms);
    if (fms.length) this.c.cmbSmartCardFmNumber.selectedIndex = 0;
    if (fm && fms.includes(fm)) this.c.cmbSmartCardFmNumber.selectedItem = fm;

    fm = this.c.cmbSectionCountersFmNumber.text;
    this.c.cmbSectionCountersFmNumber.setItems(fms);
    if (fms.length) this.c.cmbSectionCountersFmNumber.selectedIndex = 0;
    if (fm && fms.includes(fm)) this.c.cmbSectionCountersFmNumber.selectedItem = fm;
  }

  /* ---------------------------------------------- Регистрации ---------------------------------------------- */

  async loadRegistrations() {
    this.c.btnReregister.enabled = false; this.c.btnCloseFN.enabled = false; this.c.btnUpdateRestData.enabled = false;
    const response = await makeRequest(fiscalRoutes.commons.getAllRegistrations, null);
    if (response != null) {
      this.registrations = (response.registrations ?? []) as J[];
      const rows = this.registrations.filter((i) => i && typeof i.registrationData === "object" && i.registrationData)
        .map((item) => {
          const r = item.registrationData as J;
          registrationParent.set(r, item);
          return { cells: [String(r.registrationNumber), String(item.fmNumber), String(r.companyName), String(r.place), String(r.address)], tag: r };
        });
      this.c.grdRegistrations.setRows(rows);
    }
    this.openedTabs.clear();
    await this.loadCoreInfo();
  }

  /* ------------------------------------------------ Принтер ------------------------------------------------ */

  async loadPrinters() {
    const printerResponse = await makeRequest(fiscalRoutes.config.getPrinters, { fmNumber: this.printerFm });
    if (printerResponse == null) return;
    this.printerResponse = printerResponse;
    this.printers = getArray(printerResponse, "printers");
    const classes = this.printers.map((t) => getString(t, "class"));
    this.c.cmbPrinterClass.setItems(["(Нет)", ...classes]);
    const cur = has(printerResponse, "currentPrinterClass") ? getString(printerResponse, "currentPrinterClass") : null;
    this.c.cmbPrinterClass.selectedIndex = cur == null ? -1 : this.c.cmbPrinterClass.items.indexOf(cur);
    this.c.btnEditLogo.enabled = this.c.cmbPrinterClass.selectedIndex > 0;
    this.c.btnPrinterFont.enabled = this.c.cmbPrinterClass.selectedIndex > 0;
    if (has(printerResponse, "templates")) {
      const ids = getArray(printerResponse, "templates")
        .filter((t: J) => String(t.category) === "receipts" && String(t.id) !== "default").map((t: J) => String(t.id));
      this.c.cmbBillTemplate.setItems(["(По умолчанию)", ...ids]);
    }
    if (has(printerResponse, "printerBillTemplate") && getString(printerResponse, "printerBillTemplate"))
      this.c.cmbBillTemplate.text = getString(printerResponse, "printerBillTemplate");
    else this.c.cmbBillTemplate.selectedIndex = 0;

    if (!isWindowsOrLinux(this.platform)) {
      this.c.chkUsePrintQueue.enabled = false;
      this.c.btnClearPrintQueue.enabled = false;
      this.c.chkWindowsPrintToBitmap.enabled = false;
      this.c.chkWindowsPrintToBitmap.checked = false;
      this.c.chkPrinterUseCashDrawer.enabled = false;
      this.c.chkUsePrintBuffer.enabled = false;
      return;
    }
    this.c.chkUsePrintQueue.checked = !has(printerResponse, "usePrintQueue") || getBool(printerResponse, "usePrintQueue");
    this.c.chkWindowsPrintToBitmap.checked = has(printerResponse, "printToBitmaps") && getBool(printerResponse, "printToBitmaps");
    const queue = await makeRequest(fiscalRoutes.config.queryPrinterData, { query: "printQueue" }, { showError: false });
    const len = queue != null && has(queue, "queueLength") ? getInt(queue, "queueLength") : -1;
    this.c.chkUsePrintQueue.enabled = true;
    this.c.btnClearPrintQueue.enabled = len >= 0;
    this.c.btnClearPrintQueue.text = len >= 0 ? `Очистить очередь (${len})` : "Очистить очередь";
    this.c.chkWindowsPrintToBitmap.enabled = true;
    this.c.chkPrinterUseCashDrawer.checked = has(printerResponse, "useCashDrawer") && getBool(printerResponse, "useCashDrawer");
    this.c.chkUsePrintBuffer.checked = has(printerResponse, "usePrintBuffer") && getBool(printerResponse, "usePrintBuffer");
    this.c.txtReceiptCopies.value = has(printerResponse, "receiptCopies") ? getInt(printerResponse, "receiptCopies") : 0;
  }

  async savePrinterSettings(): Promise<boolean> {
    try {
      if (this.c.cmbPrinterClass.selectedIndex >= 0) {
        const config: J = this.currentPrinterConfig ?? {};
        this.printerPanel?.getConfig(config);
        if (await makeRequest(fiscalRoutes.config.setupPrinter, {
          fmNumber: this.printerFm,
          printerClass: this.c.cmbPrinterClass.selectedIndex === 0 ? "" : String(this.c.cmbPrinterClass.selectedItem),
          printerConfig: config,
          usePrintQueue: this.c.chkUsePrintQueue.checked,
          printToBitmaps: this.c.chkWindowsPrintToBitmap.checked,
          printerBillTemplate: this.c.cmbBillTemplate.selectedIndex === 0 ? "" : this.c.cmbBillTemplate.text,
          useCashDrawer: this.c.chkPrinterUseCashDrawer.checked,
          usePrintBuffer: this.c.chkUsePrintBuffer.checked,
          receiptCopies: Math.trunc(this.c.txtReceiptCopies.value),
        }) != null) {
          await showInfo("Настройки принтера установлены.");
          this.c.btnEditLogo.enabled = true;
          this.c.btnPrinterFont.enabled = true;
        }
      }
      return true;
    } catch (e) { await showError(e); return false; }
  }

  private cmbPrinterClass_SelectedIndexChanged() {
    this.c.btnEditLogo.enabled = false;
    this.c.btnPrinterFont.enabled = false;
    const sel = this.c.cmbPrinterClass.selectedItem as string | null;
    if (sel != null) {
      try {
        this.printerPanel = createPrinterControl(sel);
        this.currentPrinterData = this.printers.find((p) => String(p.class) === sel) ?? null;
        this.currentPrinterConfig = (this.printerResponse?.currentPrinterConfig as J) ?? {};
        this.c.btnEditLogo.enabled = this.c.cmbPrinterClass.selectedIndex > 0;
        this.c.btnPrinterFont.enabled = this.c.cmbPrinterClass.selectedIndex > 0;
        if (this.printerPanel) {
          this.printerPanel.setOptions(this.currentPrinterData!.options as J);
          this.printerPanel.setConfig(this.currentPrinterConfig);
        }
      } catch (e) { console.error(e); }
    } else this.printerPanel = null;
    this.c.pnlPrinterSettings.content = this.printerPanel?.view ?? null;
  }

  private async btnPrinterFont_Click() {
    const printerData = await makeRequest(fiscalRoutes.config.queryPrinterData, { fmNumber: this.printerFm, query: "fonts" });
    if (printerData != null) await new SelectPrinterFontsDialog(printerData, this.currentPrinterConfig).showDialog();
  }
  private async btnEditLogo_Click() {
    const fm = this.c.cmbPrinterFmNumber.selectedIndex > 0 ? this.c.cmbPrinterFmNumber.text : "";
    const printerData = await makeRequest(fiscalRoutes.config.queryPrinterData, { fmNumber: fm });
    if (printerData != null) await new EditLogoDialog(fm, printerData, printerData.basePrinterLogo as string).showDialog();
  }

  /* ---------------------------------------------- Смарт-карта ---------------------------------------------- */

  static parseSmartCardData(cardInfo: string | null): { fmNumber: string | null; cardReaderName: string | null } {
    if (cardInfo && cardInfo.includes("[")) {
      const parts = cardInfo.split("[");
      const last = parts[parts.length - 1];
      return { fmNumber: last.replace(/\]+$/, "").trim(), cardReaderName: cardInfo.substring(0, cardInfo.length - last.length - 1).trim() };
    }
    return { fmNumber: cardInfo, cardReaderName: null };
  }
  static async loadSmartCardsData(fmNumber: string | null = null, rnmNumber: string | null = null): Promise<[string[], string | null] | null> {
    fmNumber = MainForm.parseSmartCardData(fmNumber).fmNumber;
    const response = await makeRequest(fiscalRoutes.config.getSmartCards, { fmNumber, rnm: rnmNumber });
    if (response == null) return null;
    const result = ((response.smartCards ?? []) as J[]).filter((i) => i && typeof i === "object").map((item) => {
      const readerName = String(item.readerName);
      const options = item.options;
      return options && typeof options === "object" && !Array.isArray(options)
        ? `${readerName} [${options.fmNumber ?? ""}]` : `${readerName} [нет смарт-карты]`;
    });
    let selected: string | null = response.currentReaderName != null ? String(response.currentReaderName) : null;
    if (selected) selected = result.find((d) => d.startsWith(selected!)) ?? null;
    return [result, selected];
  }
  private async loadSmartCards() {
    if (!this.c.cmbSmartCardFmNumber.text) return;
    const data = await MainForm.loadSmartCardsData(this.c.cmbSmartCardFmNumber.text);
    if (data) {
      this.c.cmbSmartCardReader.setItems(data[0]);
      if (data[1] != null) this.c.cmbSmartCardReader.selectedItem = data[1];
    }
  }
  private async loadExternalSmartCardReaders() {
    const data = await makeRequest(fiscalRoutes.config.getExternalSmartCardReaders, null);
    if (data != null) this.c.txtExternalSmartCardReaders.text = getArray(data, "externalSmartCardReaders").map((t: J) => String(t.name)).join("\n");
  }
  private async btnSetSmartCard_Click() {
    try {
      if (this.c.cmbSmartCardReader.selectedItem != null && this.c.cmbSmartCardFmNumber.selectedItem != null) {
        const { cardReaderName } = MainForm.parseSmartCardData(this.c.cmbSmartCardReader.text);
        if (await makeRequest(fiscalRoutes.config.setupSmartCard, { fmNumber: this.c.cmbSmartCardFmNumber.text, smartCardReaderName: cardReaderName }) != null)
          await showInfo("Смарт-карта установлена.");
      }
    } catch (e) { await showError(e); }
  }
  private async btnSaveExternalSmartCards_Click() {
    const data = this.c.txtExternalSmartCardReaders.text.split(/\r?\n/).map((t) => t.trim()).filter(Boolean).map((name) => ({ name }));
    if (await makeRequest(fiscalRoutes.config.setExternalSmartCardReaders, { externalSmartCardReaders: data }) != null) {
      await new Promise((r) => setTimeout(r, 1000));
      await this.loadSmartCards();
      await showInfo("Внешние смарт-карты установлены.");
    }
  }

  /* ----------------------------------------------- Счётчики ----------------------------------------------- */

  async loadSectionCounters() {
    this.c.btnEditSectionCounter.enabled = false;
    this.c.btnDeleteSectionCounter.enabled = false;
    this.c.grdSectionCounters.setRows([]);
    if (this.c.cmbSectionCountersFmNumber.selectedIndex < 0 && isWindowsOrLinux(this.platform)) return;
    const response = await makeRequest(fiscalRoutes.config.getSectionCounters, { fmNumber: this.c.cmbSectionCountersFmNumber.text });
    if (response == null) return;
    this.sectionCounters = (response.counters ?? []) as J[];
    this.paymentTypes = new Map(((response.paymentTypes ?? []) as J[]).map((t) => [Number(t.id), String(t.name)]));
    this.c.grdSectionCounters.setRows(this.sectionCounters.map((item) => ({
      cells: [String(item.id), String(item.name), this.paymentTypes!.get(Number(item.paymentType)) ?? ""],
      tag: item,
    })));
  }

  /* --------------------------------------------- Настройки ядра --------------------------------------------- */

  private async loadWindowsCoreSettings() {
    const response = await makeRequest(fiscalRoutes.config.getCoreSettings, null);
    if (response == null) return;
    const cs = response.coreSettings;
    if (cs && typeof cs === "object" && !Array.isArray(cs)) {
      this.c.chkInternetTime.checked = has(cs, "useInternetTime") && getBool(cs, "useInternetTime");
      if (has(cs, "internetTimeServer")) this.c.cmbTimeServer.text = getString(cs, "internetTimeServer");
      if (has(cs, "sslEnabled")) {
        this.c.chkWindowsUseSsl.checked = getBool(cs, "sslEnabled");
        this.c.nmbWindowsSslPort.value = getInt(cs, "sslPort");
      }
      if (has(cs, "forceFmNumbers")) this.c.chkWindowsForceFmNumbers.checked = getBool(cs, "forceFmNumbers");
    }
  }
  private async btnSetWindowsCoreSettings_Click() {
    try {
      const coreSettings = {
        useInternetTime: this.c.chkInternetTime.checked,
        internetTimeServer: (this.c.cmbTimeServer.text ?? "").trim(),
        sslEnabled: this.c.chkWindowsUseSsl.checked,
        sslPort: Math.trunc(this.c.nmbWindowsSslPort.value),
        forceFmNumbers: this.c.chkWindowsForceFmNumbers.checked,
      };
      if (await makeRequest(fiscalRoutes.config.setCoreSettings, { coreSettings }) != null) await showInfo("Настройки ядра установлены.");
    } catch (e) { await showError(e); }
  }

  /* -------------------------------------------- Настройки модуля -------------------------------------------- */

  private async loadWindowsModuleSettings() {
    const response = await makeRequest(fiscalRoutes.config.getModuleSettings, null);
    if (response == null) return;
    this.c.chkWindowsUseTotalsInZX.checked = valueBool(response, "printTotalCountersZX");
    this.c.chkWindowsAutoWithdrawal.checked = valueBool(response, "autoWithdrawalOnZReport");
    if (has(response, "autoCloseEnabled")) {
      this.c.chkWindowsAutoClose.checked = getBool(response, "autoCloseEnabled");
      this.c.dtWindowsAutoCloseTime.date = parseTime(getString(response, "autoCloseTime"));
    }
    this.c.chkWindowsDisallowZeroReceipts.checked = has(response, "disallowZeroReceipts") && getBool(response, "disallowZeroReceipts");
    this.c.chkWindowsAutoSelectTaxMode.checked = !has(response, "autoSelectTaxMode") || getBool(response, "autoSelectTaxMode");
    if (this.c.cmbWindowsDefaultCalcType.items.length === 0) {
      const restData = await makeRequest(fiscalRoutes.commons.getRESTData, { scope: "calcItems" });
      const list = ((restData?.calcItems ?? []) as J[]).map((t) => ({ Key: Number(t.bitNumber), Value: String(t.name) }));
      this.c.cmbWindowsDefaultCalcType.setItems(list);
      if (list.length) this.c.cmbWindowsDefaultCalcType.selectedIndex = 0;
    }
    if (has(response, "defaultCalcType")) {
      const v = getInt(response, "defaultCalcType");
      this.c.cmbWindowsDefaultCalcType.selectedIndex = (this.c.cmbWindowsDefaultCalcType.items as Kv<number, string>[]).findIndex((i) => i.Key === v);
    }
    if (has(response, "disableRestart")) {
      this.c.chkEsepDisableRestart.visible = true;
      this.c.chkEsepDisableRestart.checked = getBool(response, "disableRestart");
    } else this.c.chkEsepDisableRestart.visible = false;
  }
  private async btnSetWindowsModuleSettings_Click() {
    try {
      const moduleSettings: J = {
        printTotalCountersZX: this.c.chkWindowsUseTotalsInZX.checked,
        autoWithdrawalOnZReport: this.c.chkWindowsAutoWithdrawal.checked,
        autoCloseEnabled: this.c.chkWindowsAutoClose.checked,
        autoCloseTime: timeToString(this.c.dtWindowsAutoCloseTime.date),
        disallowZeroReceipts: this.c.chkWindowsDisallowZeroReceipts.checked,
        autoSelectTaxMode: this.c.chkWindowsAutoSelectTaxMode.checked,
      };
      if (this.c.cmbWindowsDefaultCalcType.selectedIndex >= 0)
        moduleSettings.defaultCalcType = (this.c.cmbWindowsDefaultCalcType.selectedItem as Kv<number, string>).Key;
      if (this.c.chkEsepDisableRestart.visible) moduleSettings.disableRestart = this.c.chkEsepDisableRestart.checked;
      if (await makeRequest(fiscalRoutes.config.setModuleSettings, moduleSettings) != null) await showInfo("Настройки модуля установлены.");
    } catch (e) { await showError(e); }
  }
  private async loadAndroidModuleSettings() {
    const response = await makeRequest(fiscalRoutes.config.getModuleSettings, null);
    if (response == null) return;
    this.c.chkAndroidUseTotalsInZX.checked = valueBool(response, "printTotalCountersZX");
    this.c.chkAndroidAutoWithdrawal.checked = valueBool(response, "autoWithdrawalOnZReport");
    if (has(response, "archiveDocumentsDays")) this.c.nmbAndroidArchiveDocumentsDays.value = getInt(response, "archiveDocumentsDays");
    if (has(response, "autoCloseEnabled")) {
      this.c.chkAndroidAutoClose.checked = getBool(response, "autoCloseEnabled");
      this.c.dtAndroidAutoCloseTime.date = parseTime(getString(response, "autoCloseTime"));
    }
  }
  private async btnSetAndroidModuleSettings_Click() {
    try {
      const moduleSettings = {
        printTotalCountersZX: this.c.chkAndroidUseTotalsInZX.checked,
        autoWithdrawalOnZReport: this.c.chkAndroidAutoWithdrawal.checked,
        archiveDocumentsDays: Math.trunc(this.c.nmbAndroidArchiveDocumentsDays.value),
        autoCloseEnabled: this.c.chkAndroidAutoClose.checked,
        autoCloseTime: timeToString(this.c.dtAndroidAutoCloseTime.date),
      };
      if (await makeRequest(fiscalRoutes.config.setModuleSettings, moduleSettings) != null) await showInfo("Настройки модуля установлены.");
    } catch (e) { await showError(e); }
  }

  /* ------------------------------------------ Платёжные системы ------------------------------------------ */

  private async loadPaymentSettings() {
    try {
      await this.checkPaymentSystem();
      const response = await makeRequest(fiscalRoutes.config.getPaymentSettings, null);
      if (response == null) return;
      this.paymentSystems = getArray(response, "paymentSystems").filter((t) => t && typeof t === "object").map((t: J) => new PaymentSystem(t));
      this.c.lstPaymentSystems.setItems(this.paymentSystems);
      if (this.paymentSystems.length > 0) {
        this.ignoreNextPaymentSystemChange = true;
        if (this.c.lstPaymentSystems.selectedIndex >= 0) await this.refreshPaymentSystem();
        else this.c.lstPaymentSystems.selectedIndex = 0;
      }
    } catch (e) { await showError(e); }
  }
  private async savePaymentSettings() {
    try {
      this.updatePaymentSystemFields();
      await makeRequest(fiscalRoutes.config.setPaymentSettings, { paymentSystems: this.paymentSystems.map((t) => t.toJson()) });
      this.currentPaymentSystem?.reset();
    } catch (e) { await showError(e); }
  }
  private async btnAddPaymentSystem_Click() {
    try {
      const dialog = new AddPaymentSystemDialog(this.platform);
      if (await dialog.showDialog()) {
        const newItem = PaymentSystem.create(dialog.paymentSystemType, dialog.paymentSystemName);
        if (this.paymentSystems.some((p) => p.id.toLowerCase() === newItem.id.toLowerCase()))
          throw new Error("Платёжная система с таким идентификатором уже существует.");
        this.paymentSystems.push(newItem);
        this.c.lstPaymentSystems.addItem(newItem);
        this.c.lstPaymentSystems.selectedItem = newItem;
        setTimeout(async () => { this.ignoreNextPaymentSystemChange = true; await this.refreshPaymentSystem(); });
      }
    } catch (e) { await showError(e); }
  }
  private async btnDeletePaymentSystem_Click() {
    const sel = this.c.lstPaymentSystems.selectedItem as PaymentSystem | null;
    if (sel != null && await askYesNo("Вы точно хотите удалить эту платёжную систему?")) {
      this.ignoreNextPaymentSystemChange = true;
      const i = this.paymentSystems.indexOf(sel);
      this.paymentSystems.splice(i, 1);
      this.ignoreNextPaymentSystemChange = true;
      this.c.lstPaymentSystems.setItems(this.paymentSystems);
      if (this.paymentSystems.length) {
        this.ignoreNextPaymentSystemChange = true;
        this.c.lstPaymentSystems.selectedIndex = Math.min(i, this.paymentSystems.length - 1);
      }
      this.ignoreNextPaymentSystemChange = true;
      await this.refreshPaymentSystem();
    }
  }
  private async btnExportPaymentSystems_Click() {
    try {
      this.updatePaymentSystemFields();
      const data = { paymentSystems: this.paymentSystems.map((t) => t.toJson()) };
      await saveTextFile(toJsonText(data), [{ name: "JSON files (*.json)", extensions: ["json"] }]);
    } catch (e) { await showError(e); }
  }
  private updatePaymentSystemFields() {
    const p = this.currentPaymentSystem;
    if (!p) return;
    p.paymentNames = this.c.txtPaymentNames.text.trim();
    p.enabled = this.c.chkPaymentSystemEnabled.checked;
    p.paymentTimeoutInSeconds = Math.trunc(this.c.txtPaymentTimeoutInSeconds.value);
    p.refundsDisabled = this.c.chkPaymentRefundsDisabled.checked;
    p.useIconInQr = this.c.chkUseIconInQr.checked;
    p.sendToServer = this.c.chkSendToServer.checked;
    p.title = this.c.txtPaymentSystemTitle.text.trim();
  }
  private async checkPaymentSystem() {
    this.updatePaymentSystemFields();
    if (!this.ignoreNextPaymentSystemChange && this.currentPaymentSystem?.isChanged
      && await askYesNo("Вы хотите сохранить изменения в платёжной системе?")) await this.savePaymentSettings();
    setTimeout(() => { this.ignoreNextPaymentSystemChange = false; });
  }
  private async refreshPaymentSystem() {
    try {
      await this.checkPaymentSystem();
      this.currentPaymentSystem?.reset();
      this.currentPaymentSystem?.hidePanel(this.c.pnlPaymentControl);
      this.currentPaymentSystem = this.c.lstPaymentSystems.selectedItem as PaymentSystem | null;
      const p = this.currentPaymentSystem;
      if (p) {
        this.c.txtPaymentNames.text = p.paymentNames;
        this.c.chkPaymentSystemEnabled.checked = p.enabled;
        this.c.txtPaymentTimeoutInSeconds.value = p.paymentTimeoutInSeconds;
        this.c.chkPaymentRefundsDisabled.checked = p.refundsDisabled;
        this.c.chkUseIconInQr.checked = p.useIconInQr;
        this.c.chkSendToServer.checked = p.sendToServer;
        this.c.txtPaymentSystemTitle.text = p.title;
        await p.showPanel(this.platform, this.c.pnlPaymentControl);
      } else {
        this.c.txtPaymentNames.text = "";
        this.c.chkPaymentSystemEnabled.checked = false;
        this.c.chkPaymentRefundsDisabled.checked = false;
        this.c.chkUseIconInQr.checked = false;
        this.c.chkSendToServer.checked = false;
        this.c.txtPaymentTimeoutInSeconds.value = 300;
      }
    } catch (e) { await showError(e); }
  }

  /* -------------------------------------------- Настройки сервиса -------------------------------------------- */

  private async loadWindowsServiceSettings() {
    const r = await makeRequest(fiscalRoutes.config.getServiceSettings, null);
    if (r == null) return;
    this.c.chkAutomaticWindowsServiceUpdates.checked = getBool(r, "automaticServiceUpdates");
    this.c.btnCreateBackup.enabled = this.c.chkUseBackups.enabled = has(r, "useAutomaticBackups");
    this.c.chkUseBackups.checked = has(r, "useAutomaticBackups") && getBool(r, "useAutomaticBackups");
    this.blankMode = this.c.chkEnableBlankCore.checked = has(r, "enableBlankCore") && getBool(r, "enableBlankCore");
    this.esepMode = this.c.chkEnableEsepCore.checked = has(r, "enableEsepCore") && getBool(r, "enableEsepCore");
    this.c.chkDisableRequestQueue.checked = has(r, "disableRequestQueue") && getBool(r, "disableRequestQueue");
  }
  private async btnSetWindowsServiceSettings_Click() {
    try {
      if (await makeRequest(fiscalRoutes.config.setServiceSettings, {
        automaticServiceUpdates: this.c.chkAutomaticWindowsServiceUpdates.checked,
        useAutomaticBackups: this.c.chkUseBackups.checked,
        enableBlankCore: this.c.chkEnableBlankCore.checked,
        enableEsepCore: this.c.chkEnableEsepCore.checked,
        disableRequestQueue: this.c.chkDisableRequestQueue.checked,
      }) != null) {
        await showInfo("Настройки сервиса установлены.");
        if (this.esepMode !== this.c.chkEnableEsepCore.checked || this.blankMode !== this.c.chkEnableBlankCore.checked) this.restart();
      }
    } catch (e) { await showError(e); }
  }
  private async btnCheckWindowsForUpdates_Click() {
    try {
      const response = await makeRequest(fiscalRoutes.config.checkForUpdates, null);
      if (response == null) return;
      const version = response.serviceUpdateVersion == null ? "" : String(response.serviceUpdateVersion);
      if (version) {
        if (await messageBox(`Обнаружено обновление сервиса до версии ${version}. Обновить?`, "Обновление", "yesno", "question") === "yes"
          && await makeRequest(fiscalRoutes.config.serviceUpdate, null) != null) await showInfo("Обновление сервиса запущено.");
      } else await showInfo("У вас уже сервис самой последней версии.");
    } catch (e) { await showError(e); }
  }
  private async loadAndroidServiceSettings() {
    const r = await makeRequest(fiscalRoutes.config.getServiceSettings, null);
    if (r == null) return;
    this.c.btnAndroidCreateBackup.enabled = this.c.chkAndroidUseBackups.enabled = has(r, "useAutomaticBackups");
    this.c.chkAndroidUseBackups.checked = has(r, "useAutomaticBackups") && getBool(r, "useAutomaticBackups");
    this.blankMode = this.c.chkAndroidEnableBlankCore.checked = has(r, "enableBlankCore") && getBool(r, "enableBlankCore");
  }
  private async btnSetAndroidServiceSettings_Click() {
    try {
      if (await makeRequest(fiscalRoutes.config.setServiceSettings, {
        useAutomaticBackups: this.c.chkAndroidUseBackups.checked,
        enableBlankCore: this.c.chkAndroidEnableBlankCore.checked,
      }) != null) {
        await showInfo("Настройки сервиса установлены.");
        if (this.blankMode !== this.c.chkAndroidEnableBlankCore.checked) this.restart();
      }
    } catch (e) { await showError(e); }
  }

  /* ------------------------------------------------- OPOS ------------------------------------------------- */

  private async loadOPOSSettings() {
    try {
      const response = await makeRequest(fiscalRoutes.commons.getRESTData, null);
      if (response != null) {
        const st = getArray(getObject(response, "taxRates")!, "st").filter((t) => t && typeof t === "object");
        this.c.cmbOPOSStRate.setItems(st.map((t: J) => ({ Key: getInt(t, "rate"), Value: `${getDecimal(t, "rate")}%` })));
      }
    } catch (e) { await showError(e); }
    this.c.cmbOPOSCharset.selectedIndex = 0;
    try {
      const key = await invokeCmd<{ serviceUrl: string; fmNumber: string; stRate: string; charset: string } | null>("opos_read");
      if (!key) throw new Error("нет ключа");
      this.c.chkUseOPOSDriver.checked = true;
      this.c.txtOPOSServiceURL.text = key.serviceUrl ?? "";
      this.c.txtOPOSFmNumber.text = key.fmNumber ?? "";
      const rate = parseInt(key.stRate || "0", 10);
      this.c.cmbOPOSStRate.selectedIndex = (this.c.cmbOPOSStRate.items as Kv<number, string>[]).findIndex((t) => t.Key === rate);
      if (key.charset) this.c.cmbOPOSCharset.selectedItem = key.charset;
    } catch { this.c.chkUseOPOSDriver.checked = false; }
  }
  private async btnSetupOPOSDriver_Click() {
    try {
      if (!this.c.chkUseOPOSDriver.checked) { await invokeCmd("opos_delete"); return; }
      const url = this.c.txtOPOSServiceURL.text.trim();
      const fm = this.c.txtOPOSFmNumber.text.trim();
      if (!url) throw new Error("Не указан адрес сервиса");
      try { new URL(url); } catch { throw new Error("Некорректный адрес сервиса"); }
      if (!fm || fm.length < 16 || !/^\d+$/.test(fm)) throw new Error("Некорректный номер ФМ, номер ФМ должен быть числом длиной 16 символов");
      if (this.c.cmbOPOSStRate.selectedIndex < 0) throw new Error("Не выбрана ставка НСП");
      await invokeCmd("opos_write", { config: {
        serviceUrl: url, fmNumber: fm,
        stRate: String((this.c.cmbOPOSStRate.selectedItem as Kv<number, string>).Key),
        charset: this.c.cmbOPOSCharset.selectedIndex > 0 ? String(this.c.cmbOPOSCharset.selectedItem) : "",
      } });
    } catch (e) { await showError(e); }
  }

  private async loadTaxRates() {
    const response = await makeRequest(fiscalRoutes.config.getTaxRates, { scope: "taxRates" });
    if (response != null) {
      this.vatRates = getArray(response, "vat").map((t: J) => new TaxRate(t));
      this.stRates = getArray(response, "st").map((t: J) => new TaxRate(t));
    }
  }

  dispose() { RequestHelper.terminate(); instance = null; }
}

/** Вид главного окна: шапка, боковой список вкладок (lstTabs) и текущая TabPage. */
export function MainFormView({ form }: { form: MainForm }) {
  const f = form.f;
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  React.useEffect(() => { form.load().catch((e) => showError(e)); return () => form.dispose(); }, [form]);
  const navigation = f.c.lstTabs;
  return (
    <>
      <FormBody f={f} controls={spec.controls.filter((c) => c !== tabControl && c !== tabList)} />
      <Tabs orientation="vertical" activation="manual" value={form.selectedTab}
        onValueChange={(value) => {
          const index = form.pages.findIndex((page) => page.name === value);
          if (index >= 0 && index < navigation.items.length) navigation.selectedIndex = index;
        }}>
        <TabsList aria-label="Разделы конфигуратора" style={at(tabList)}
          className="flex-col gap-1 overflow-y-auto border-(--ui-border) pr-2">
          {form.pages.map((page, index) => (
            <TabsTab key={page.name} value={page.name} disabled={index >= navigation.items.length}
              className="section-tab relative m-0 h-auto min-h-8 shrink-0 justify-start rounded-md border-0 px-3 py-1.5 text-left text-(--ui-foreground) hover:bg-(--app-hover) data-[selected]:bg-(--ui-muted) data-[selected]:font-semibold data-[selected]:before:absolute data-[selected]:before:inset-y-1.5 data-[selected]:before:left-0 data-[selected]:before:w-[3px] data-[selected]:before:rounded-full data-[selected]:before:bg-(--app-accent-fg)">
              {display(page.text)}
            </TabsTab>
          ))}
        </TabsList>
        {form.pages.map((page) => (
          <TabsPanel key={page.name} value={page.name} className="p-0"
            style={at({ x: TAB_X, y: TAB_Y, w: page.w, h: page.h })}>
            {page.name === form.selectedTab && <FormBody f={f} controls={page.children?.map((control) =>
              control.name === "txtStatus" ? { ...control, type: "JsonView" } : control
            )} />}
          </TabsPanel>
        ))}
      </Tabs>
    </>
  );
}
