import type { FormSpec } from "@/ui/form";
import { UserCtl } from "@/ui/winform";
import { getArray, getBool, getInt, getString, has, parseIntStrict, req, vBool, vInt, vNum, vStr, type J } from "@/lib/json";
import { askYesNo, showError } from "@/ui/window";
import windowsSpec from "@/gen/WindowsPrinterControl.json";
import bluetoothSpec from "@/gen/BluetoothPrinterControl.json";
import tcpSpec from "@/gen/TCPPrinterControl.json";
import escPosSpec from "@/gen/EscPosPrinterControl.json";
import shtrikhSpec from "@/gen/ShtrikhMPrinterControl.json";
import atolSpec from "@/gen/AtolPrinterControl.json";

export interface IPrinterControl {
  readonly view: React.ReactNode;
  readonly flowView: React.ReactNode;
  setOptions(options: J): void;
  setConfig(config: J): void;
  getConfig(config: J): void;
}

const paperWidth = (text: string) => {
  const num = parseIntStrict(text.trim().replace(/м+$/, ""));
  if (num > 100 || num < 30) throw new Error("Ширина бумаги ожидается между 30мм и 100мм");
  return num;
};
const names = (arr: unknown) => ((arr ?? []) as J[]).map((t) => req(t, "name"));

class WindowsPrinterControl extends UserCtl implements IPrinterControl {
  constructor() { super(windowsSpec as unknown as FormSpec); }
  setOptions(options: J) { this.c.cmbPrinterName.setItems(getArray(options, "printers").map((t: J) => getString(t, "name"))); }
  setConfig(config: J) {
    this.c.cmbPrinterName.selectedItem = getString(config, "printerName");
    if (has(config, "paperWidthMm")) this.c.cmbPaperWidth.text = getInt(config, "paperWidthMm") + "мм";
    else this.c.cmbPaperWidth.selectedIndex = 0;
    if (has(config, "printerContrast")) this.c.txtContrast.value = Number(config.printerContrast);
    if (has(config, "useEscPos")) this.c.chkUseEscPos.checked = getBool(config, "useEscPos");
    if (has(config, "endDelay")) this.c.nmbEndDelay.value = getInt(config, "endDelay");
  }
  getConfig(config: J) {
    if (this.c.cmbPrinterName.selectedItem == null) throw new Error("Не выбрано имя принтера");
    config.printerName = String(this.c.cmbPrinterName.selectedItem);
    if (this.c.cmbPaperWidth.selectedIndex !== 0) config.paperWidthMm = paperWidth(this.c.cmbPaperWidth.text);
    else delete config.paperWidthMm;
    if (this.c.txtContrast.value !== 1) config.printerContrast = this.c.txtContrast.value;
    else delete config.printerContrast;
    config.useEscPos = this.c.chkUseEscPos.checked;
    config.endDelay = Math.trunc(this.c.nmbEndDelay.value);
  }
}

/** Общая часть Bluetooth/TCP: режим «Графический/Текстовый», кодировка, промотка, резка. */
abstract class EscGraphicTextControl extends UserCtl {
  protected setCommon(config: J) {
    this.c.cmbPaperWidth.text = (vStr(config, "paperWidthMm") ?? "") + "мм";
    const mode = vStr(config, "mode");
    this.c.cmbMode.selectedIndex = mode === "graphic" ? 0 : mode === "text" ? 1 : -1;
    this.c.cmbCharset.text = vStr(config, "charset") ?? "";
    this.c.nmbPaperFeed.value = Math.trunc(vNum(config, "paperFeedMm"));
    this.c.chkCutPaper.checked = vBool(config, "cutPaper");
  }
  protected readCommon() {
    const num = paperWidth(this.c.cmbPaperWidth.text);
    if (this.c.cmbMode.selectedItem == null) throw new Error("Выберите режим");
    const charset = this.c.cmbCharset.text;
    if (!charset) throw new Error("Выберите кодировку");
    return { num, charset, mode: this.c.cmbMode.selectedIndex !== 1 ? "graphic" : "text" };
  }
}

class BluetoothPrinterControl extends EscGraphicTextControl implements IPrinterControl {
  constructor() { super(bluetoothSpec as unknown as FormSpec); }
  setOptions(options: J) { this.c.cmbPrinterName.setItems(names(options.printers)); }
  setConfig(config: J) { this.c.cmbPrinterName.selectedItem = vStr(config, "printerName"); this.setCommon(config); }
  getConfig(config: J) {
    if (this.c.cmbPrinterName.selectedItem == null) throw new Error("Не выбрано имя принтера");
    const { num, charset, mode } = this.readCommon();
    config.printerName = String(this.c.cmbPrinterName.selectedItem);
    config.mode = mode;
    config.charset = charset;
    config.paperWidthMm = num;
    config.paperFeedMm = this.c.nmbPaperFeed.value;
    config.cutPaper = this.c.chkCutPaper.checked;
  }
}

class TCPPrinterControl extends EscGraphicTextControl implements IPrinterControl {
  constructor() { super(tcpSpec as unknown as FormSpec); }
  setOptions() { /* нет опций */ }
  setConfig(config: J) {
    this.c.txtPrinterAddress.text = vStr(config, "printerAddress") ?? "";
    this.c.nmbPrinterPort.value = vInt(config, "printerPort");
    this.setCommon(config);
  }
  getConfig(config: J) {
    const address = this.c.txtPrinterAddress.text.trim();
    if (!address) throw new Error("Не указан адрес принтера");
    const { num, charset, mode } = this.readCommon();
    config.printerAddress = address;
    config.printerPort = Math.trunc(this.c.nmbPrinterPort.value);
    config.mode = mode;
    config.charset = charset;
    config.paperWidthMm = num;
    config.paperFeedMm = this.c.nmbPaperFeed.value;
    config.cutPaper = this.c.chkCutPaper.checked;
  }
}

const cutIndex = (v: string | null) => (v === "half" ? 1 : v === "full" ? 2 : 0);
const cutName = (i: number) => (i === 1 ? "half" : i === 2 ? "full" : "none");

class EscPosPrinterControl extends UserCtl implements IPrinterControl {
  constructor() { super(escPosSpec as unknown as FormSpec); }
  protected handlers() {
    return {
      "optNetwork.CheckedChanged": () => this.c.txtHost.focus(),
      "optLocal.CheckedChanged": () => this.c.cmbPortName.focus(),
    };
  }
  setOptions(options: J) { this.c.cmbPortName.setItems(names(options.serialPorts)); }
  setConfig(config: J) {
    this.c.cmbPortName.selectedItem = vStr(config, "serialPortName");
    this.c.cmbBaudRate.selectedItem = vStr(config, "serialBaudRate");
    this.c.cmbPaperWidth.text = vInt(config, "paperWidthMm") + "мм";
    const mode = vStr(config, "mode");
    this.c.cmbMode.selectedIndex = mode === "text" ? 0 : mode === "graphic" ? 1 : -1;
    this.c.cmbCharset.text = vStr(config, "charset") ?? "";
    this.c.nmbPaperFeed.value = vInt(config, "paperFeedLn");
    this.c.cmbCutMode.selectedIndex = cutIndex(vStr(config, "cutMode"));
    if (has(config, "connectionMode")) {
      if (vStr(config, "connectionMode") === "serial") this.c.optLocal.checked = true;
      else this.c.optNetwork.checked = true;
    }
    if (has(config, "tcpHost")) this.c.txtHost.text = vStr(config, "tcpHost") ?? "";
    if (has(config, "tcpPort")) this.c.txtPort.value = vInt(config, "tcpPort");
  }
  getConfig(config: J) {
    let baud = 0;
    if (this.c.optLocal.checked) {
      if (this.c.cmbPortName.selectedItem == null) throw new Error("Не выбрано имя порта");
      baud = parseIntStrict(this.c.cmbBaudRate.text);
      if (baud === 0) throw new Error("Не выбрана скорость порта");
    }
    if (this.c.optNetwork.checked && !this.c.txtHost.text) throw new Error("Не указан хост");
    if (this.c.cmbMode.selectedItem == null) throw new Error("Выберите режим");
    const charset = this.c.cmbCharset.text;
    if (!charset) throw new Error("Выберите кодировку");
    const num = paperWidth(this.c.cmbPaperWidth.text);
    if (this.c.cmbCutMode.selectedItem == null) throw new Error("Выберите режим отрезки");
    config.connectionMode = this.c.optLocal.checked ? "serial" : "tcp";
    config.serialPortName = this.c.cmbPortName.selectedItem == null ? null : String(this.c.cmbPortName.selectedItem);
    config.serialBaudRate = baud;
    config.tcpHost = this.c.txtHost.text?.trim();
    config.tcpPort = Math.trunc(this.c.txtPort.value);
    config.mode = this.c.cmbMode.selectedIndex !== 1 ? "text" : "graphic";
    config.charset = charset;
    config.paperWidthMm = num;
    config.paperFeedLn = Math.trunc(this.c.nmbPaperFeed.value);
    config.cutMode = cutName(this.c.cmbCutMode.selectedIndex);
  }
}

class ShtrikhMPrinterControl extends UserCtl implements IPrinterControl {
  constructor() { super(shtrikhSpec as unknown as FormSpec); }
  setOptions(options: J) { this.c.cmbPortName.setItems(names(options.ports)); }
  setConfig(config: J) {
    this.c.cmbPortName.selectedItem = req(config, "portName");
    this.c.cmbBaudRate.selectedItem = req(config, "baudRate");
    this.c.cmbPaperWidth.text = req(config, "paperWidthMm") + "мм";
    const mode = req(config, "mode");
    this.c.cmbMode.selectedIndex = mode === "text" ? 0 : mode === "graphic" ? 1 : -1;
    this.c.cmbCharset.text = req(config, "charset");
    this.c.nmbPaperFeed.value = Math.trunc(Number(req(config, "paperFeedLn")));
    this.c.cmbCutMode.selectedIndex = cutIndex(req(config, "cutMode"));
    req(config, "qrGraphicMode");
    this.c.chkQrGraphicMode.checked = vBool(config, "qrGraphicMode");
  }
  getConfig(config: J) {
    if (this.c.cmbPortName.selectedItem == null) throw new Error("Не выбрано имя порта");
    const baud = parseIntStrict(this.c.cmbBaudRate.text);
    if (baud === 0) throw new Error("Не выбрана скорость порта");
    if (this.c.cmbMode.selectedItem == null) throw new Error("Выберите режим");
    const charset = this.c.cmbCharset.text;
    if (!charset) throw new Error("Выберите кодировку");
    const num = paperWidth(this.c.cmbPaperWidth.text);
    if (this.c.cmbCutMode.selectedItem == null) throw new Error("Выберите режим отрезки");
    config.portName = String(this.c.cmbPortName.selectedItem);
    config.baudRate = baud;
    config.mode = this.c.cmbMode.selectedIndex !== 1 ? "text" : "graphic";
    config.charset = charset;
    config.paperWidthMm = num;
    config.paperFeedLn = this.c.nmbPaperFeed.value;
    config.cutMode = cutName(this.c.cmbCutMode.selectedIndex);
    config.qrGraphicMode = this.c.chkQrGraphicMode.checked;
  }
}

/**
 * АТОЛ: параметры подключения (atolConfig) задаются окном свойств драйвера ДТО10 (fptr10.dll) на машине,
 * где установлен драйвер. Конфигурация сохраняется и передаётся как есть; окно свойств драйвера недоступно.
 */
class AtolPrinterControl extends UserCtl implements IPrinterControl {
  private atolConfig: string | null = null;
  constructor() { super(atolSpec as unknown as FormSpec); }
  protected handlers() {
    const noDriver = () => showError(new Error("Драйвер АТОЛ (ДТО10) недоступен в этой версии конфигуратора"));
    return {
      "btnConfigureAtol.Click": noDriver,
      "btnDeleteHeaders.Click": async () => {
        if (await askYesNo("Это действие приведёт к полной очистке заголовка на ККМ, продолжать?", "Подтверждение")) await noDriver();
      },
    };
  }
  setOptions() { /* нет опций */ }
  setConfig(config: J) {
    this.atolConfig = has(config, "atolConfig") ? JSON.stringify(config.atolConfig) : null;
    if (config.qrOverlay === undefined) throw new Error("Object reference not set to an instance of an object.");
    this.c.chkQrOverlay.checked = vBool(config, "qrOverlay");
    const mode = req(config, "mode");
    this.c.cmbMode.selectedIndex = mode === "text" ? 0 : mode === "graphic" ? 1 : -1;
  }
  getConfig(config: J) {
    if (!this.atolConfig) throw new Error("Выберите параметры Атол");
    if (this.c.cmbMode.selectedIndex < 0) throw new Error("Выберите режим печати");
    config.atolConfig = JSON.parse(this.atolConfig);
    config.mode = this.c.cmbMode.selectedIndex !== 1 ? "text" : "graphic";
    config.qrOverlay = this.c.chkQrOverlay.checked;
  }
}

export function createPrinterControl(cls: string): IPrinterControl | null {
  switch (cls) {
    case "windows_generic": return new WindowsPrinterControl();
    case "bluetooth_esc": return new BluetoothPrinterControl();
    case "tcp_esc": return new TCPPrinterControl();
    case "esc_pos": return new EscPosPrinterControl();
    case "shtrikh_m": return new ShtrikhMPrinterControl();
    case "atol": return new AtolPrinterControl();
    default: return null;
  }
}
