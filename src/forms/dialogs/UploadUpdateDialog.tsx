import spec from "@/gen/UploadUpdateDialog.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { getInt, getString } from "@/lib/json";
import { messageBox, showError, showInfo } from "@/ui/window";
import { fileSize, pickFile, readFileChunk } from "@/lib/files";

const INTERNAL_ERROR = 1;
const BUFFER = 1024000;

export class UploadUpdateDialog extends WinDialog {
  private id = crypto.randomUUID();
  private filter: { name: string; extensions: string[] };
  private extension: string;
  position = 0;
  private isUploading = false;
  constructor(platform: string) {
    super(spec as unknown as FormSpec);
    const android = platform.toLowerCase() === "android";
    this.extension = android ? ".apk" : ".zip";
    this.filter = android ? { name: "APK file (*.apk)", extensions: ["apk"] } : { name: "Installation archive (*.zip)", extensions: ["zip"] };
  }
  onLoad() { this.c.btnBrowse.focus(); }
  override close(result: true | null = null) { this.cancelUpload(); super.close(result); }
  private cancelUpload() { if (this.isUploading) { this.isUploading = false; this.c.btnOk.enabled = false; } }

  private async upload() {
    const c = this.c;
    if (this.isUploading) { this.cancelUpload(); return; }
    const fileName = c.txtFile.text.trim();
    if (!fileName) return;
    const length = await fileSize(fileName);
    if (length == null) throw new Error("Файл обновления не найден");
    const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")).toLowerCase() : "";
    if (ext !== this.extension) throw new Error("Неверный формат файла обновления, должен быть " + this.extension);
    try {
      this.isUploading = true;
      c.btnOk.text = "Отмена";
      c.btnBrowse.enabled = false;
      c.txtFile.readOnly = true;
      while (this.isUploading) {
        const size = Math.min(BUFFER, length - this.position);
        const data = await readFileChunk(fileName, this.position, size);
        let isFinal = false;
        if (size + this.position === length) {
          isFinal = true;
          c.progressBar.value = 100;
          if (await messageBox("Обновление загружено. Установить?", "Обновление", "yesno", "question") !== "yes") return;
        }
        const response = await makeRequest(fiscalRoutes.config.uploadCustomUpdate, { id: this.id, pos: this.position, data, isFinal }, { isBackground: true });
        const status = getInt(response!, "status");
        if (status !== 0) {
          if (status === INTERNAL_ERROR) this.position = 0;
          throw new Error(getString(response!, "errorMessage"));
        }
        if (isFinal) {
          this.position = 0;
          c.statusStrip1.text = "Установка запущена";
          await showInfo("Установка обновления запущена.");
          this.isUploading = false;
          continue;
        }
        this.position += size;
        c.progressBar.value = Math.trunc(this.position * 100 / length);
        c.statusStrip1.text = `Загружено ${Math.trunc(this.position / 1024)}КБ из ${Math.trunc(length / 1024)}КБ`;
      }
    } catch (e) { await showError(e); }
    finally {
      c.btnOk.text = "Загрузить и установить";
      this.isUploading = false;
      c.btnOk.enabled = true;
      c.btnBrowse.enabled = true;
      c.txtFile.readOnly = false;
      c.progressBar.value = 0;
    }
  }

  protected handlers() {
    return {
      btnOk_Click: async () => { try { await this.upload(); } catch (e) { await showError(e); } },
      btnBrowse_Click: async () => {
        if (this.isUploading) return;
        const path = await pickFile("Выберите файл обновления", [this.filter]);
        if (path) { this.c.txtFile.text = path; this.position = 0; }
      },
      txtFile_TextChanged: () => { this.position = 0; },
    };
  }
}
