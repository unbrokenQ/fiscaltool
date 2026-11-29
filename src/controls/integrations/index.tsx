import type { Ctl, FormSpec } from "@/ui/form";
import { devlog } from "@/lib/devlog";
import { UserCtl } from "@/ui/winform";
import { deepClone, getArray, getBool, getDecimal, getInt, getObject, getString, has, parseIntStrict, type J } from "@/lib/json";
import { showError } from "@/ui/window";
import { uriToString } from "@/controls/payments/controls";
import goodooSpec from "@/gen/GoodooControl.json";
import moySkladSpec from "@/gen/MoySkladControl.json";
import rkeeperSpec from "@/gen/RKeeperControl.json";
import snkSpec from "@/gen/SnkTerminalControl.json";

const count = (o: J) => Object.keys(o).length;

export abstract class BaseIntegrationControl extends UserCtl {
  abstract setConfig(config: J): void;
  abstract getConfig(): J;
}

class GoodooControl extends BaseIntegrationControl {
  constructor() { super(goodooSpec as unknown as FormSpec); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtClientId.text = getArray(config, "clientIds").filter((t) => t && typeof t === "object")
      .map((t: J) => `${getString(t, "clientId")};${getInt(t, "terminalId")}`).join("\n");
    if (has(config, "integrationUrl")) this.c.txtIntegrationUrl.text = getString(config, "integrationUrl");
  }
  getConfig() {
    const text = this.c.txtClientId.text.trim();
    if (!text) throw new Error("Необходимо указать идентификатор клиента");
    const o: J = {
      clientIds: text.split(/\r?\n/).filter((l) => l.length > 0).map((t) => {
        const a = t.trim().split(";");
        if (a.length < 2) throw new Error("Index was outside the bounds of the array.");
        return { clientId: a[0].trim(), terminalId: parseIntStrict(a[1].trim()) };
      }),
    };
    const url = this.c.txtIntegrationUrl.text.trim();
    if (url) o.integrationUrl = url;
    return o;
  }
}

class MoySkladControl extends BaseIntegrationControl {
  constructor() { super(moySkladSpec as unknown as FormSpec); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtHttpPort.value = getInt(config, "httpPort");
    this.c.nmbSt.value = getDecimal(config, "st");
    this.c.txtStoreId.text = getString(config, "storeId");
    if (has(config, "disablePrintReceipts")) this.c.chkDisablePrintReceipts.checked = getBool(config, "disablePrintReceipts");
  }
  getConfig() {
    const storeId = this.c.txtStoreId.text.trim();
    if (!storeId) throw new Error("Не указан идентификатор кассы");
    return { httpPort: Math.trunc(this.c.txtHttpPort.value), st: this.c.nmbSt.value, storeId, disablePrintReceipts: this.c.chkDisablePrintReceipts.checked };
  }
}

class RKeeperControl extends BaseIntegrationControl {
  constructor() { super(rkeeperSpec as unknown as FormSpec); }
  setConfig(config: J) {
    if (count(config) === 0) return;
    this.c.txtUrl.text = getString(config, "rKeeperUrl");
    this.c.txtUsername.text = getString(config, "username");
    this.c.txtPassword.text = getString(config, "password");
    this.c.txtHttpPort.value = getInt(config, "httpPort");
    this.c.chkForceOrderClose.checked = !has(config, "forceOrderClose") || getBool(config, "forceOrderClose");
  }
  getConfig() {
    return {
      rKeeperUrl: uriToString(this.c.txtUrl.text.trim()), username: this.c.txtUsername.text.trim(), password: this.c.txtPassword.text.trim(),
      httpPort: Math.trunc(this.c.txtHttpPort.value), forceOrderClose: this.c.chkForceOrderClose.checked,
    };
  }
}

class SnkTerminalControl extends BaseIntegrationControl {
  constructor() { super(snkSpec as unknown as FormSpec); }
  setConfig(config: J) {
    this.c.cmbIntegrationId.selectedIndex = 0;
    if (count(config) === 0) return;
    this.c.txtStationId.text = getString(config, "stationId");
    this.c.txtPumpId.text = getArray(config, "pumpIds").map(String).join(", ");
    this.c.txtPassword.text = getString(config, "password");
    this.c.cmbIntegrationId.text = getString(config, "integrationId");
  }
  getConfig() {
    const stationId = this.c.txtStationId.text.trim();
    if (!stationId) throw new Error("Необходимо указать идентификатор АЗС");
    const pumps = [...new Set(this.c.txtPumpId.text.trim().split(",").map((t) => t.trim()))].filter((t) => t.length > 0);
    if (pumps.length === 0) throw new Error("Необходимо указать идентификаторы колонок");
    const integrationId = this.c.cmbIntegrationId.text?.trim();
    if (!integrationId) throw new Error("Необходимо указать интеграцию");
    return { stationId, pumpIds: pumps, password: this.c.txtPassword.text.trim(), integrationId };
  }
}

export async function getIntegrationControl(_platform: string, type: string, config: J | null): Promise<BaseIntegrationControl | null> {
  config ??= {};
  let result: BaseIntegrationControl | null = null;
  try {
    switch (type.toLowerCase()) {
      case "rkeeper": result = new RKeeperControl(); break;
      case "goodoo": result = new GoodooControl(); break;
      case "snkterminal": result = new SnkTerminalControl(); break;
      case "moy_sklad": result = new MoySkladControl(); break;
      default: throw new Error("Неизвестный тип интеграции: " + type);
    }
    result.setConfig(config);
  } catch (e) { await showError(e); }
  return result;
}

/** Controls.Integrations.Integration */
export class Integration {
  private originalObject: J;
  private panel: BaseIntegrationControl | null = null;
  id = ""; type = ""; enabled = false; config: J | null = {};
  constructor(source: J | null) {
    if (source == null) { this.originalObject = {}; return; }
    this.originalObject = deepClone(source);
    this.id = getString(source, "id");
    this.type = getString(source, "type");
    this.enabled = getBool(source, "enabled");
    this.config = getObject(source, "config");
  }
  static create(type: string, id: string) {
    const i = new Integration(null);
    i.type = type; i.id = id; i.config = {};
    i.originalObject = i.toJson();
    return i;
  }
  toString() { return this.id; }
  get isChanged() {
    const now = this.toJson();
    const changed = JSON.stringify(this.originalObject) !== JSON.stringify(now);
    if (changed) devlog.diff(`Integration ${String(now.id ?? "")}`, this.originalObject, now);
    return changed;
  }
  hidePanel(pnl: Ctl) { this.panel = null; pnl.content = null; }
  async showPanel(platform: string, pnl: Ctl) {
    pnl.content = null;
    this.panel = await getIntegrationControl(platform, this.type, this.config);
    pnl.content = this.panel?.view ?? null;
  }
  toJson(): J {
    if (this.panel) this.config = this.panel.getConfig();
    return { id: this.id, type: this.type, enabled: this.enabled, config: this.config };
  }
  reset() { this.originalObject = this.toJson(); }
}
