import rawSpec from "@/gen/ConnectForm.json";
import type { FormSpec, Handlers } from "@/ui/form";
import { FormModel } from "@/ui/form";
import { RequestHelper, fiscalRoutes, makeRequest } from "@/lib/api";
import { getSetting, saveSetting } from "@/lib/settings";
import { commandLineArgs, invokeCmd, isTauri } from "@/lib/native";

/** Разметка оригинала без USB-блока (optUSB, cmbUsbDevice, btnRefreshUsb, cmbUsbMode и подписи). */
const USB = new Set(["optUSB", "cmbUsbDevice", "label2", "btnRefreshUsb", "cmbUsbMode", "label3"]);
const spec: FormSpec = (() => {
  const s = structuredClone(rawSpec) as FormSpec;
  s.controls = s.controls.filter((c) => !USB.has(c.name));
  const btn = s.controls.find((c) => c.name === "btnConnect")!;
  btn.y = 72;
  s.height = btn.y + btn.h + 10;
  return s;
})();

type Kv = { Key: string; Value: string };

export interface CoreInfo { coreMode: string; platform: string; serialNumber: string }

export class ConnectForm {
  readonly f = new FormModel(spec);
  readonly c = this.f.c;
  private serviceMap = new Map<string, string>();
  private discovering = false;
  constructor(private onConnected: (info: CoreInfo) => void) {
    this.f.handlers = this.handlers();
  }

  private handlers(): Handlers {
    return {
      "btnConnect.Click": () => this.btnConnect_Click(),
      "cmbUrl.DropDown": () => this.refreshDNS(),
    };
  }

  /** Часть ConnectForm_Load, которая должна быть готова до первого кадра (иначе мигают пустые поля). */
  async prepare() {
    this.c.cmbUrl.text = await getSetting("LastUrl", "http://localhost:4445");
    this.c.optNetwork.checked = true;
  }

  /** Остальное из ConnectForm_Load: фокус, аргумент `connect <url>`, mDNS. Вызывается после показа окна. */
  async onLoad() {
    this.c.cmbUrl.focus();
    const args = await commandLineArgs().catch(() => [] as string[]);
    for (let i = 0; i < args.length; i++) {
      const arg = args[i].toLowerCase().replace(/^-+/, "");
      if (arg === "connect" && args.length > i + 1) {
        this.c.optNetwork.checked = true;
        this.c.cmbUrl.text = args[i + 1];
        queueMicrotask(() => this.btnConnect_Click());
      }
    }
    this.queryServices();
  }

  private refreshDNS() {
    const text = this.c.cmbUrl.text;
    this.c.cmbUrl.setItems([{ Key: "", Value: "(загрузка)" } satisfies Kv]);
    this.c.cmbUrl.text = text;
    this.serviceMap.clear();
    this.queryServices();
  }

  private async queryServices() {
    if (this.discovering) return;
    this.discovering = true;
    try {
      // Вне Tauri (vite dev в браузере) mDNS недоступен: пустой результат, чтобы убрать «(загрузка)».
      const found = isTauri ? await invokeCmd<{ url: string; name: string }[]>("discover_cores") : [];
      for (const s of found) this.serviceMap.set(s.url, `${s.url} [${s.name.split(".")[0]}]`);
      const text = this.c.cmbUrl.text;
      const list: Kv[] = [...this.serviceMap].sort(([a], [b]) => a.localeCompare(b)).map(([Key, Value]) => ({ Key, Value }));
      if (list.length || this.c.cmbUrl.items.some((i) => (i as Kv).Key === "")) this.c.cmbUrl.setItems(list);
      this.c.cmbUrl.text = text;
    } catch { /* как в оригинале: ошибки mDNS игнорируются */ }
    finally { this.discovering = false; }
  }

  async btnConnect_Click() {
    let url = this.c.cmbUrl.text.trim();
    const sel = this.c.cmbUrl.selectedItem as Kv | null;
    if (this.c.cmbUrl.selectedIndex >= 0 && sel?.Key) url = sel.Key;
    RequestHelper.init(url);
    const response = await makeRequest(fiscalRoutes.config.getCoreInfo, null);
    if (response != null) {
      const info: CoreInfo = {
        coreMode: String(response.coreMode),
        platform: response.platform != null ? String(response.platform) : "windows",
        serialNumber: response.serialNumber != null ? String(response.serialNumber) : "",
      };
      await saveSetting("LastUrl", RequestHelper.serverUrl);
      await saveSetting("UseUsb", "False");
      this.onConnected(info);
    }
  }
}
