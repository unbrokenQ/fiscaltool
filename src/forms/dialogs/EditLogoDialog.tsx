import spec from "@/gen/EditLogoDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import type { J } from "@/lib/json";
import { askYesNo, showError, showInfo } from "@/ui/window";
import { pickFile, readFileBase64 } from "@/lib/files";

type Bmp = HTMLCanvasElement;

function loadBitmap(base64: string, mime = "image/png"): Promise<Bmp> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext("2d")!.drawImage(img, 0, 0);
      resolve(c);
    };
    img.onerror = () => reject(new Error("Parameter is not valid."));
    img.src = `data:${mime};base64,${base64}`;
  });
}
const saveBitmap = (b: Bmp) => b.toDataURL("image/png").split(",")[1];

export class EditLogoDialog extends WinDialog {
  private defaultLogo: Bmp | null = null;
  private originalLogo: Bmp | null = null;
  private logo: Bmp | null = null;
  private logoWidth: number;
  private logoHeight: number;
  private ready: Promise<void>;

  constructor(private fmNumber: string, data: J, defaultLogo: string | null) {
    super(spec as unknown as FormSpec);
    const text: string | null = data.logo == null ? null : String(data.logo);
    this.logoWidth = Math.trunc(Number(data.logoWidth));
    this.logoHeight = Math.trunc(Number(data.logoHeight));
    this.c.btnClear.enabled = text != null;
    this.ready = (async () => {
      if (defaultLogo) { try { this.defaultLogo = await loadBitmap(defaultLogo); } catch { /* как в оригинале */ } }
      if (text) { try { this.originalLogo = await loadBitmap(text); this.setLogo(this.processLogo(this.originalLogo)); } catch { /* как в оригинале */ } }
    })();
  }
  async onLoad() { await this.ready; this.updateState(); }

  private updateState() {
    const pct = this.c.pctPreview, pnl = this.c.pnlPreview, ctl = this.c.pnlControls;
    pct.height = Math.trunc((pct.spec.w - 30) / this.logoWidth * this.logoHeight) + 30;
    pnl.height = Math.min(pct.height, window.screen.availHeight - 200);
    ctl.top = pct.top + pnl.height;
    this.f.height = ctl.top + ctl.height;
    this.paintPreview();
    this.c.btnUpload.enabled = this.logo != null;
    this.c.btnLoadDefault.enabled = this.defaultLogo != null;
  }
  private paintPreview() {
    const pct = this.c.pctPreview;
    const w = pct.spec.w, h = pct.height;
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    const logo = this.logo;
    if (logo) {
      const mw = w - 30, mh = h - 30;
      let lw = logo.width, lh = logo.height;
      if (logo.width > mw) { lw = mw; lh = Math.trunc(mw / logo.width * logo.height); }
      if (lh > mh) { lh = mh; lw = Math.trunc(mh / logo.height * logo.width); }
      g.imageSmoothingEnabled = false;
      g.drawImage(logo, Math.trunc(w / 2) - Math.trunc(lw / 2), 0, lw, lh);
    }
    g.strokeStyle = "#006400"; g.lineWidth = 1;
    g.strokeRect(15.5, 15.5, w - 30, h - 30);
    pct.image = cv.toDataURL("image/png");
  }
  private setLogo(b: Bmp | null) { this.logo = b; this.updateState(); }
  /** Масштабирование под logoWidth×logoHeight и бинаризация (A<50 или яркость>127 → белый). */
  private processLogo(b: Bmp | null): Bmp | null {
    if (!b) return null;
    let w: number, h: number;
    if (b.width > this.logoWidth) { w = this.logoWidth; h = Math.trunc(b.height * this.logoWidth / b.width); }
    else { w = b.width; h = b.height; }
    if (h > this.logoHeight) { h = this.logoHeight; w = Math.trunc(b.width * this.logoHeight / b.height); }
    const out = document.createElement("canvas");
    out.width = Math.max(1, w); out.height = Math.max(1, h);
    const g = out.getContext("2d")!;
    g.drawImage(b, 0, 0, b.width, b.height, 0, 0, out.width, out.height);
    const img = g.getImageData(0, 0, out.width, out.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i + 3] < 50 || Math.trunc(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) > 127 ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return out;
  }

  protected handlers() {
    return {
      "btnLoadFile.Click": async () => {
        try {
          const path = await pickFile("Выберите картинку для логотипа", [{ name: "*.png;*.jpg;*.jpeg;*.bmp;*.gif", extensions: ["png", "jpg", "jpeg", "bmp", "gif"] }]);
          if (!path) return;
          const ext = path.split(".").pop()!.toLowerCase();
          const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
          this.setLogo(this.processLogo(await loadBitmap(await readFileBase64(path), mime)));
        } catch (e) { await showError(e); }
      },
      "btnUpload.Click": async () => {
        const param = { fmNumber: this.fmNumber, logo: saveBitmap(this.logo!) };
        if (await makeRequest(fiscalRoutes.config.uploadPrinterLogo, param) != null) {
          setTimeout(() => showInfo("Логотип установлен."));
          this.c.btnClear.enabled = true;
          try {
            await new Promise((r) => setTimeout(r, 1000));
            await makeRequest(fiscalRoutes.commons.selfTest, param);
          } catch (e) { await showError(e); }
        }
      },
      "btnClear.Click": async () => {
        if (!await askYesNo("Точно хотите удалить логотип?")) return;
        const param = { fmNumber: this.fmNumber };
        if (await makeRequest(fiscalRoutes.config.uploadPrinterLogo, param) == null) return;
        setTimeout(() => showInfo("Логотип удалён."));
        this.c.btnClear.enabled = false;
        this.setLogo(null);
        try {
          await new Promise((r) => setTimeout(r, 1000));
          await makeRequest(fiscalRoutes.commons.selfTest, param);
        } catch (e) { await showError(e); }
      },
      "btnLoadDefault.Click": () => this.setLogo(this.processLogo(this.defaultLogo)),
      "btnReset.Click": () => this.setLogo(this.processLogo(this.originalLogo)),
    };
  }
}
