import type { Ctl } from "@/ui/form";
import { deepClone, getBool, getInt, getObject, getString, has, type J } from "@/lib/json";
import { type BasePaymentControl, getPaymentControl } from "./controls";
import { devlog } from "@/lib/devlog";

/** Controls.PaymentSystems.PaymentSystem */
export class PaymentSystem {
  private originalObject: J;
  private panel: BasePaymentControl | null = null;
  private source: J | null = null;
  id = ""; type = ""; title = ""; enabled = false; refundsDisabled = false; useIconInQr = false; sendToServer = false;
  paymentNames = ""; paymentTimeoutInSeconds = 300; config: J | null = {};

  constructor(source: J | null) {
    if (source == null) { this.originalObject = {}; return; }
    this.source = source;
    if (!has(source, "refundsDisabled")) source.refundsDisabled = false;
    this.originalObject = deepClone(source);
    this.id = getString(source, "id");
    this.type = getString(source, "type");
    this.title = has(source, "title") ? getString(source, "title") : this.id;
    this.enabled = getBool(source, "enabled");
    this.paymentNames = getString(source, "paymentNames");
    this.paymentTimeoutInSeconds = getInt(source, "paymentTimeoutInSeconds");
    this.config = getObject(source, "config");
    this.refundsDisabled = getBool(source, "refundsDisabled");
    this.useIconInQr = has(source, "useIconInQr") && getBool(source, "useIconInQr");
    this.sendToServer = has(source, "sendToServer") && getBool(source, "sendToServer");
  }
  static create(type: string, id: string) {
    const p = new PaymentSystem(null);
    p.type = type; p.id = id; p.title = ""; p.config = {}; p.paymentNames = ""; p.paymentTimeoutInSeconds = 300;
    p.originalObject = p.toJson();
    return p;
  }
  get displayId() { return `${this.id} (${this.type})`; }
  toString() { return this.displayId; }
  get isChanged() {
    const now = this.toJson();
    const changed = JSON.stringify(this.originalObject) !== JSON.stringify(now);
    if (changed) devlog.diff(`PaymentSystem ${this.displayId}`, this.originalObject, now);
    return changed;
  }

  hidePanel(pnl: Ctl) { this.panel = null; pnl.content = null; }
  async showPanel(platform: string, pnl: Ctl) {
    pnl.content = null;
    this.panel = await getPaymentControl(platform, this.type, this.config);
    pnl.content = this.panel?.flowView ?? null;
  }
  toJson(): J {
    if (this.panel) this.config = this.panel.getConfig();
    const o: J = this.source == null ? {} : deepClone(this.source);
    o.id = this.id; o.type = this.type; o.title = this.title; o.enabled = this.enabled;
    o.paymentNames = this.paymentNames; o.paymentTimeoutInSeconds = this.paymentTimeoutInSeconds;
    o.config = this.config; o.refundsDisabled = this.refundsDisabled; o.useIconInQr = this.useIconInQr; o.sendToServer = this.sendToServer;
    return o;
  }
  reset() { try { this.originalObject = this.toJson(); } catch { this.originalObject = {}; } }
}
