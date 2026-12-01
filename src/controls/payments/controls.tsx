import { UserCtl } from "@/ui/winform";
import { getArray, getBool, getInt, getString, has, parseIntStrict, type J } from "@/lib/json";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { showError } from "@/ui/window";
import type { FormSpec } from "@/ui/form";
import { specs } from "./specs";

/** new Uri(text).ToString() */
export function uriToString(text: string): string {
  try {
    const u = new URL(text);
    if (!u.protocol || !/^[a-z][a-z0-9+.-]*:$/i.test(u.protocol)) throw new Error();
    return u.toString();
  } catch { throw new Error("Invalid URI: The format of the URI could not be determined."); }
}
/** IPAddress.Parse */
function parseIp(text: string): string {
  const v4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
  if (v4.test(text)) return text.split(".").map((p) => String(parseInt(p, 10))).join(".");
  if (/^[0-9a-f:]+$/i.test(text) && text.includes(":")) return text.toLowerCase();
  throw new Error("An invalid IP address was specified.");
}
const parseLong = (s: string) => parseIntStrict(s);
const count = (o: J) => Object.keys(o).length;
const getLong = getInt;

export abstract class BasePaymentControl extends UserCtl {
  constructor(spec: FormSpec) { super(spec); }
  abstract setConfig(config: J): Promise<void> | void;
  abstract getConfig(): J;
}

class AndroidPayMobControl extends BasePaymentControl {
  constructor() { super(specs.AndroidPayMobControl); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.cmbService.text = getString(config, "service");
    const text = getString(config, "serverId");
    if (!text) this.c.cmbServerId.selectedIndex = 0; else this.c.cmbServerId.text = text;
    this.c.txtPassword.text = getString(config, "password");
    this.c.chkFullRefunds.checked = has(config, "fullRefunds") && getBool(config, "fullRefunds");
  }
  getConfig() {
    return {
      service: this.c.cmbService.text?.trim() ?? "",
      serverId: this.c.cmbServerId.selectedIndex !== 0 ? this.c.cmbServerId.text : "",
      password: this.c.txtPassword.text?.trim() ?? "",
      fullRefunds: this.c.chkFullRefunds.checked,
    };
  }
}

class AndroidPosSoftControl extends BasePaymentControl {
  constructor() { super(specs.AndroidPosSoftControl); this.c.cmbService.selectedIndex = 0; this.c.cmbPackage.selectedIndex = 0; }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.cmbService.text = getString(config, "serviceAction");
    this.c.cmbPackage.text = getString(config, "servicePackage");
  }
  getConfig() { return { serviceAction: this.c.cmbService.text?.trim() ?? "", servicePackage: this.c.cmbPackage.text }; }
}

class ArcusControl extends BasePaymentControl {
  constructor() { super(specs.ArcusControl); }
  setConfig(config: J) {
    if (has(config, "arcusPath")) this.c.txtArcusPath.text = getString(config, "arcusPath");
    if (has(config, "currencyCode")) this.c.txtCurrencyCode.text = getString(config, "currencyCode");
    if (has(config, "arcusId")) this.c.txtArcusId.text = getString(config, "arcusId");
  }
  getConfig() { return { arcusPath: this.c.txtArcusPath.text.trim(), currencyCode: this.c.txtCurrencyCode.text.trim(), arcusId: this.c.txtArcusId.text.trim() }; }
}

/** Bakai / Kicb / KicbWin: адрес + «печатать слипы». */
class SlipControl extends BasePaymentControl {
  constructor(spec: FormSpec, private field: string, private txt: string, private asUri: boolean) { super(spec); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c[this.txt].text = getString(config, this.field);
    if (has(config, "printSlips")) this.c.chkPrintSlips.checked = !!config.printSlips;
  }
  getConfig() {
    const t = this.c[this.txt].text.trim();
    return { [this.field]: this.asUri ? uriToString(t) : t, printSlips: this.c.chkPrintSlips.checked };
  }
}

class CPosControl extends BasePaymentControl {
  constructor() { super(specs.CPosControl); }
  setConfig(config: J) {
    if (count(config) !== 0) {
      this.c.chkUsePayouts.checked = getBool(config, "usePayouts");
      this.c.txtCustomConfigFolder.text = has(config, "customConfigFolder") ? String(config.customConfigFolder) : "";
    }
  }
  getConfig() {
    const text = this.c.txtCustomConfigFolder.text.trim();
    const o: J = { usePayouts: this.c.chkUsePayouts.checked };
    if (text) o.customConfigFolder = text;
    return o;
  }
}

class DemirQrControl extends BasePaymentControl {
  constructor() { super(specs.DemirQrControl); this.c.cmbApiVersion.selectedIndex = 0; this.c.cmbMerchantProvider.selectedIndex = 0; }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtIBAN.text = getString(config, "iban");
    this.c.txtMCC.text = getString(config, "mcc");
    this.c.txtMerchantId.text = getString(config, "merchantId");
    if (has(config, "apiVersion")) this.c.cmbApiVersion.selectedItem = String(getInt(config, "apiVersion"));
    if (has(config, "merchantName")) this.c.txtMerchantName.text = getString(config, "merchantName");
    if (has(config, "merchantProvider")) {
      this.c.cmbMerchantProvider.selectedItem = getString(config, "merchantProvider");
      this.c.cmbMerchantProvider.text = getString(config, "merchantProvider");
    }
  }
  getConfig() {
    const text = this.c.cmbApiVersion.selectedItem == null ? "" : String(this.c.cmbApiVersion.selectedItem);
    if (!text) throw new Error("Выберите версию протокола");
    return {
      iban: this.c.txtIBAN.text.trim(), mcc: this.c.txtMCC.text.trim(), merchantId: this.c.txtMerchantId.text.trim(),
      apiVersion: parseIntStrict(text), merchantProvider: this.c.cmbMerchantProvider.text.trim(), merchantName: this.c.txtMerchantName.text.trim(),
    };
  }
}

class EldikQrControl extends BasePaymentControl {
  constructor() { super(specs.EldikQrControl); }
  setConfig(config: J) { if (has(config, "apiKey")) this.c.txtApiKey.text = getString(config, "apiKey"); }
  getConfig() { return { apiKey: this.c.txtApiKey.text.trim() }; }
}

/** Finik / OptimaQr: accountId + apiKey. */
class AccountKeyControl extends BasePaymentControl {
  setConfig(config: J) {
    if (has(config, "accountId")) {
      this.c.txtAccountId.text = getString(config, "accountId");
      this.c.txtApiKey.text = getString(config, "apiKey");
    }
  }
  getConfig() { return { accountId: this.c.txtAccountId.text.trim(), apiKey: this.c.txtApiKey.text.trim() }; }
}

class KozenControl extends BasePaymentControl {
  constructor(private platform: string) { super(specs.KozenControl); }
  setConfig(config: J) {
    if (has(config, "serviceUrl")) this.c.txtServiceUrl.text = getString(config, "serviceUrl");
    this.c.chkPrintReceipts.checked = has(config, "printReceipts") && getBool(config, "printReceipts");
    if (this.platform.toLowerCase() === "android") {
      this.c.chkIsApp2App.visible = true;
      this.c.chkIsApp2App.checked = has(config, "isApp2App") && getBool(config, "isApp2App");
    } else this.c.chkIsApp2App.visible = false;
  }
  getConfig() {
    const url = uriToString(this.c.txtServiceUrl.text.trim());
    return { serviceUrl: url, printReceipts: this.c.chkPrintReceipts.checked, isApp2App: this.c.chkIsApp2App.checked };
  }
}

class MinuControl extends BasePaymentControl {
  constructor() { super(specs.MinuControl); }
  setConfig(config: J) {
    this.c.cmbPackageId.text = config.packageId == null ? "" : String(config.packageId);
    if (!this.c.cmbPackageId.text) this.c.cmbPackageId.selectedIndex = 0;
    this.c.cmbPaymentType.selectedItem = config.paymentType == null ? null : String(config.paymentType);
  }
  getConfig() {
    if (!this.c.cmbPackageId.text) throw new Error("Выберите сервис");
    if (this.c.cmbPaymentType.selectedItem == null) throw new Error("Выберите тип оплаты");
    return { packageId: this.c.cmbPackageId.text, paymentType: String(this.c.cmbPaymentType.selectedItem) };
  }
}

class MinuQrControl extends BasePaymentControl {
  constructor() { super(specs.MinuQrControl); }
  setConfig(config: J) {
    if (count(config) === 0 || !has(config, "username")) return;
    this.c.txtUsername.text = getString(config, "username");
    this.c.txtPassword.text = getString(config, "password");
    this.c.txtTerminalNo.text = getString(config, "terminalNo");
  }
  getConfig() { return { username: this.c.txtUsername.text.trim(), password: this.c.txtPassword.text.trim(), terminalNo: this.c.txtTerminalNo.text }; }
}

class MkassaControl extends BasePaymentControl {
  constructor() { super(specs.MkassaControl); }
  setConfig(config: J) {
    if (has(config, "url")) this.c.txtUrl.text = getString(config, "url");
    this.c.chkUsePayouts.checked = has(config, "usePayouts") && getBool(config, "usePayouts");
    if (has(config, "branch")) this.c.txtBranch.text = String(config.branch);
    if (has(config, "branchNumber")) this.c.txtBranchNumber.text = String(config.branchNumber);
    if (has(config, "cashboxNumber")) this.c.txtCashboxNumber.text = String(config.cashboxNumber);
    this.c.chkUseCachedTransactions.checked = !has(config, "useCachedTransactions") || getBool(config, "useCachedTransactions");
  }
  getConfig() {
    const url = uriToString(this.c.txtUrl.text.trim());
    return {
      url, usePayouts: this.c.chkUsePayouts.checked, branch: this.c.txtBranch.text.trim(),
      branchNumber: parseLong(this.c.txtBranchNumber.text), cashboxNumber: parseLong(this.c.txtCashboxNumber.text),
      useCachedTransactions: this.c.chkUseCachedTransactions.checked,
    };
  }
}

class MkassaQrControl extends BasePaymentControl {
  constructor() { super(specs.MkassaQrControl); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtApiKey.text = getString(config, "apiKey");
    this.c.txtLogin.text = getString(config, "login");
    this.c.txtPassword.text = getString(config, "password");
    this.c.txtBranch.value = has(config, "branchId") ? getLong(config, "branchId") : getLong(config, "branch");
    this.c.txtCashier.value = has(config, "cashier") ? getLong(config, "cashier") : 0;
  }
  getConfig() {
    return {
      apiKey: this.c.txtApiKey.text.trim(), login: this.c.txtLogin.text.trim(), password: this.c.txtPassword.text.trim(),
      branchId: Math.trunc(this.c.txtBranch.value), cashier: Math.trunc(this.c.txtCashier.value),
    };
  }
}

class NewCasControl extends BasePaymentControl {
  constructor() { super(specs.NewCasControl); }
  setConfig(config: J) {
    if (has(config, "url")) {
      this.c.txtUrl.text = getString(config, "url");
      this.c.txtPaymentType.text = getString(config, "paymentType");
    }
  }
  getConfig() { return { url: uriToString(this.c.txtUrl.text.trim()), paymentType: this.c.txtPaymentType.text.trim() }; }
}

class ODengiControl extends BasePaymentControl {
  constructor() { super(specs.ODengiControl); this.c.cmbServiceUrl.selectedIndex = 0; }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtLogin.text = getString(config, "login");
    this.c.txtPassword.text = getString(config, "password");
    if (has(config, "serviceUrl")) this.c.cmbServiceUrl.selectedItem = getString(config, "serviceUrl");
  }
  getConfig() {
    if (this.c.cmbServiceUrl.selectedIndex < 0) throw new Error("Не выбран URL");
    return { login: this.c.txtLogin.text.trim(), password: this.c.txtPassword.text.trim(), serviceUrl: String(this.c.cmbServiceUrl.selectedItem) };
  }
}

class OptimaControl extends BasePaymentControl {
  constructor() { super(specs.OptimaControl); }
  setConfig(config: J) {
    if (has(config, "url")) this.c.txtUrl.text = getString(config, "url");
    this.c.chkUseDecimals.checked = has(config, "useDecimals") && getBool(config, "useDecimals");
    this.c.chkUseDecimalPoint.checked = has(config, "useDecimalPoint") && getBool(config, "useDecimalPoint");
  }
  getConfig() {
    return { url: uriToString(this.c.txtUrl.text.trim()), useDecimals: this.c.chkUseDecimals.checked, useDecimalPoint: this.c.chkUseDecimalPoint.checked };
  }
}

class OptimaQr2Control extends BasePaymentControl {
  constructor() { super(specs.OptimaQr2Control); }
  setConfig(config: J) {
    if (has(config, "legalPartyId")) {
      this.c.txtLegalPartyId.text = getString(config, "legalPartyId");
      this.c.txtCashCode.text = getString(config, "cashCode");
      this.c.txtSalePointCode.text = getString(config, "salePointCode");
      this.c.txtApiKey.text = getString(config, "apiKey");
    }
  }
  getConfig() {
    const legalPartyId = parseLong(this.c.txtLegalPartyId.text.trim());
    const salePointCode = parseLong(this.c.txtSalePointCode.text.trim());
    const cashCode = parseLong(this.c.txtCashCode.text.trim());
    return { salePointCode, cashCode, legalPartyId, apiKey: this.c.txtApiKey.text.trim() };
  }
}

type Kv = { Key: string; Value: string };
class PayMobControl extends BasePaymentControl {
  constructor() { super(specs.PayMobControl); }
  async setConfig(config: J) {
    const usb = await makeRequest(fiscalRoutes.config.getUsbDevices, null);
    if (usb != null) {
      const map = new Map<string, string>();
      for (const t of getArray(usb, "usbDevices") as J[]) map.set(String(t.id), String(t.name));
      this.c.cmbUsbDevice.setItems([...map].map(([Key, Value]) => ({ Key, Value }) satisfies Kv));
      if (map.size) this.c.cmbUsbDevice.selectedIndex = 0;
    }
    if (count(config) !== 0) {
      this.c.chkUseUSB.checked = getBool(config, "useUSB");
      this.c.chkUseWeb.checked = getBool(config, "useWeb");
      const dev = has(config, "usbDevice") ? (config.usbDevice == null ? "" : String(config.usbDevice)) : "";
      this.c.cmbUsbDevice.selectedIndex = (this.c.cmbUsbDevice.items as Kv[]).findIndex((i) => i.Key === dev);
      this.c.cmbService.text = getString(config, "service");
      const serviceId = getString(config, "serverId");
      if (!serviceId) this.c.cmbServerId.selectedIndex = 0; else this.c.cmbServerId.text = serviceId;
      this.c.txtPassword.text = getString(config, "password");
      this.c.txtWebAddress.text = getString(config, "webAddress");
      if (has(config, "requestTimeoutInSeconds")) this.c.txtRequestTimeoutInSeconds.value = getInt(config, "requestTimeoutInSeconds");
      this.c.chkWindowsPayMobFullRefunds.checked = has(config, "fullRefunds") && getBool(config, "fullRefunds");
    }
  }
  getConfig() {
    const text = this.c.txtWebAddress.text?.trim() ?? "";
    if (text) uriToString(text);
    return {
      useUSB: this.c.chkUseUSB.checked,
      useWeb: this.c.chkUseWeb.checked,
      usbDevice: (this.c.cmbUsbDevice.selectedItem as Kv | null)?.Key ?? null,
      service: this.c.cmbService.text?.trim() ?? "",
      serverId: this.c.cmbServerId.selectedIndex !== 0 ? this.c.cmbServerId.text : "",
      password: this.c.txtPassword.text?.trim() ?? "",
      webAddress: text,
      requestTimeoutInSeconds: Math.trunc(this.c.txtRequestTimeoutInSeconds.value),
      fullRefunds: this.c.chkWindowsPayMobFullRefunds.checked,
    };
  }
}

class PayMobWebControl extends BasePaymentControl {
  constructor() { super(specs.PayMobWebControl); }
  setConfig(config: J) {
    if (has(config, "url")) {
      this.c.txtUrl.text = getString(config, "url");
      const b = (k: string) => has(config, k) && getBool(config, k);
      this.c.chkFullRefunds.checked = b("fullRefunds");
      this.c.chkPrintPaymentReceipts.checked = b("printPaymentReceipts");
      this.c.chkPrintRefundReceipts.checked = b("printRefundReceipts");
      this.c.chkPrintCloseDayReceipts.checked = !has(config, "printCloseShiftReceipts") || getBool(config, "printCloseShiftReceipts");
      this.c.chkUseCachedTransactions.checked = !has(config, "useCachedTransactions") || getBool(config, "useCachedTransactions");
      this.c.chkPrintXReport.checked = b("printXReport");
    }
  }
  getConfig() {
    return {
      url: uriToString(this.c.txtUrl.text.trim()),
      fullRefunds: this.c.chkFullRefunds.checked,
      printPaymentReceipts: this.c.chkPrintPaymentReceipts.checked,
      printRefundReceipts: this.c.chkPrintRefundReceipts.checked,
      printCloseShiftReceipts: this.c.chkPrintCloseDayReceipts.checked,
      useCachedTransactions: this.c.chkUseCachedTransactions.checked,
      printXReport: this.c.chkPrintXReport.checked,
    };
  }
}

class PosSoftControl extends BasePaymentControl {
  constructor() { super(specs.PosSoftControl); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtHost.text = getString(config, "host");
    this.c.txtPort.value = getInt(config, "port");
  }
  getConfig() { return { host: parseIp(this.c.txtHost.text.trim()), port: Math.trunc(this.c.txtPort.value) }; }
}

class SlkPaymentControl extends BasePaymentControl {
  constructor() { super(specs.SlkPaymentControl); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtAccountId.text = getString(config, "accountId");
    this.c.txtBank.text = getString(config, "bank");
  }
  getConfig() { return { accountId: this.c.txtAccountId.text.trim(), bank: this.c.txtBank.text.trim() }; }
}

class TokenControl extends BasePaymentControl {
  constructor() { super(specs.TokenControl); }
  setConfig(config: J) { if (has(config, "qrDelay")) this.c.txtQrDelay.value = getInt(config, "qrDelay"); }
  getConfig() { return { qrDelay: Math.trunc(this.c.txtQrDelay.value) }; }
}

class UnifiedPosControl extends BasePaymentControl {
  constructor() { super(specs.UnifiedPosControl); }
  setConfig(config: J) { if (has(config, "packageId")) this.c.cmbService.text = getString(config, "packageId"); }
  getConfig() {
    if (!this.c.cmbService.text.trim()) throw new Error("Не выбрана платежная система");
    return { packageId: this.c.cmbService.text.trim() };
  }
}

class VendotekControl extends BasePaymentControl {
  constructor() { super(specs.VendotekControl); }
  setConfig(config: J) {
    if (has(config, "ipHost")) {
      this.c.txtHost.text = getString(config, "ipHost");
      this.c.txtPort.text = String(getInt(config, "ipPort"));
    }
  }
  getConfig() {
    const host = this.c.txtHost.text.trim();
    const port = parseIntStrict(this.c.txtPort.text);
    if (!host) throw new Error("Хост не может быть пустым");
    return { ipHost: host, ipPort: port };
  }
}

class ZeroPayControl extends BasePaymentControl {
  constructor() { super(specs.ZeroPayControl); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtUsername.text = getString(config, "username");
    this.c.txtPassword.text = getString(config, "password");
    this.c.txtPartnerId.text = getString(config, "partnerId");
    this.c.txtPartnerTermId.text = getString(config, "partnerTermId");
    this.c.txtPartnerCatalogId.text = getString(config, "catalogPartnerId");
  }
  getConfig() {
    return {
      username: this.c.txtUsername.text.trim(), password: this.c.txtPassword.text.trim(), partnerId: this.c.txtPartnerId.text.trim(),
      partnerTermId: this.c.txtPartnerTermId.text.trim(), catalogPartnerId: this.c.txtPartnerCatalogId.text.trim(),
    };
  }
}

/** BasePaymentControl.GetControl(platform, type, config). */
export async function getPaymentControl(platform: string, type: string, config: J | null): Promise<BasePaymentControl | null> {
  config ??= {};
  let result: BasePaymentControl | null = null;
  const android = platform === "android";
  try {
    switch (type) {
      case "payMob": case "cct": case "CCT": result = android ? new AndroidPayMobControl() : new PayMobControl(); break;
      case "mkassa": result = new MkassaControl(); break;
      case "mkassa_QR": result = new MkassaQrControl(); break;
      case "cPos": result = new CPosControl(); break;
      case "posSoft": result = android ? new AndroidPosSoftControl() : new PosSoftControl(); break;
      case "unifiedPos": result = new UnifiedPosControl(); break;
      case "optima": result = new OptimaControl(); break;
      case "optima_QR": result = new AccountKeyControl(specs.OptimaQrControl); break;
      case "optima_QR2": result = new OptimaQr2Control(); break;
      case "oDengi": case "ODengi": result = new ODengiControl(); break;
      case "payMob_Web": case "cct_Web": case "CCT_Web": result = new PayMobWebControl(); break;
      case "vendotek": result = new VendotekControl(); break;
      case "demir_QR": result = new DemirQrControl(); break;
      case "token": case "demir": result = new TokenControl(); break;
      case "kicb": result = android ? new SlipControl(specs.KicbControl, "vendorId", "txtVendorId", false)
        : new SlipControl(specs.KicbWinControl, "serviceAddress", "txtServiceAddress", true); break;
      case "NewCas": result = new NewCasControl(); break;
      case "finik": result = new AccountKeyControl(specs.FinikControl); break;
      case "minu_QR": result = new MinuQrControl(); break;
      case "minu": result = new MinuControl(); break;
      case "zeroPay": result = new ZeroPayControl(); break;
      case "slk": result = new SlkPaymentControl(); break;
      case "kozen": result = new KozenControl(platform); break;
      case "arcus": result = new ArcusControl(); break;
      case "eldik_QR": result = new EldikQrControl(); break;
      case "bakai": result = new SlipControl(specs.BakaiControl, "url", "txtUrl", true); break;
      default: throw new Error("Неизвестный тип платежной системы: " + type);
    }
    await result.setConfig(config);
  } catch (e) { await showError(e); }
  return result;
}
