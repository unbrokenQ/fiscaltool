import spec1 from "@/gen/ServiceMenuDialog.json";
import spec2 from "@/gen/ServiceMenuDialog2.json";
import type { FormSpec } from "@/ui/form";
import { WinDialog } from "@/ui/winform";
import { fiscalRoutes, makeRequest } from "@/lib/api";
import { askYesNo } from "@/ui/window";
import { MainForm } from "../MainForm";
import { LogsDialog } from "./LogsDialog";
import { RestoreBackupDialog } from "./RestoreBackupDialog";
import { ForcedCloseFNDialog } from "./ForcedCloseFNDialog";
import { InternalQueueSettingsDialog } from "./InternalQueueSettingsDialog";
import { UploadUpdateDialog } from "./UploadUpdateDialog";
import { OverrideSettingsDialog } from "./OverrideSettingsDialog";
import { DocumentEditorDialog } from "./DocumentEditorDialog";
import { QueueSettingsDialog } from "./QueueSettingsDialog";
import { LocalQueueSettingsDialog } from "./LocalQueueSettingsDialog";

/** BeginInvoke(Close) + ShowDialog(MainForm): меню закрывается, следующее окно открывается поверх главного. */
const thenOpen = (menu: WinDialog, next: () => WinDialog<any>) => { menu.close(true); setTimeout(() => next().showDialog()); };

export class ServiceMenuDialog extends WinDialog {
  constructor() { super(spec1 as unknown as FormSpec); }
  protected handlers() {
    return {
      btnLogs_Click: () => thenOpen(this, () => new LogsDialog()),
      btnRestoreBackup_Click: () => thenOpen(this, () => new RestoreBackupDialog()),
      btnForceCloseFN_Click: async () => {
        const fmNumber = MainForm.instance.fmNumber;
        if (await askYesNo(`Внимание! Принудительное закрытие ФН ${fmNumber} предназначено лишь для разрешения конфликтов данных и должно использоваться лишь в крайних случаях. Продолжать?`)) {
          const regData = await makeRequest(fiscalRoutes.commons.getRegistrationStatus, { fmNumber });
          if (regData != null) thenOpen(this, () => new ForcedCloseFNDialog(regData));
        }
      },
      btnInternalQueueParameters_Click: () => thenOpen(this, () => new InternalQueueSettingsDialog()),
      btnUploadUpdate_Click: () => new UploadUpdateDialog(MainForm.instance.platform).showDialog(),
      btnOverrideTaxRates_Click: () => new OverrideSettingsDialog().showDialog(),
    };
  }
}

export class ServiceMenuDialog2 extends WinDialog {
  constructor() { super(spec2 as unknown as FormSpec); }
  protected handlers() {
    return {
      btnDocumentEditor_Click: () => thenOpen(this, () => new DocumentEditorDialog()),
      btnQueueSettings_Click: () => thenOpen(this, () => new QueueSettingsDialog()),
      btnLocalQueues_Click: () => thenOpen(this, () => new LocalQueueSettingsDialog()),
      btnTestPinCode_Click: async () => {
        if (await askYesNo("Выполнить операцию?", "Подтверждение")) await makeRequest(fiscalRoutes.config.testPinCode, null);
      },
    };
  }
}
