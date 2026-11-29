# Аудит API: оригинал ↔ порт

Сгенерировано `tools/api_audit.py` 2026-11-29. Живое ядро: `http://localhost:4447` (`dotnet FiscalCoreService.dll`, SMART_CARD, без регистрации).

- Вызовов `RequestHelper.MakeRequest` в оригинале: **113** (по graphify: 105 вызывающих методов). Вызовов `makeRequest` в порте: **98**.
- Команд в оригинале: **77**. Перенесены все, кроме 4 команд вкладки «Пользователи», которую оригинал всегда удаляет из TabControl.
- Ключи запросов и читаемые поля ответов сверены по каждой команде. Найденные экстрактором расхождения проверены вручную, все они оказались ложными:
  - в порте сокращённая запись `{ fmNumber }`, а в C# `JObject` собирается в переменной до вызова;
  - поля читаются через хелперы;
  - поля, которые читает только Android-ветка.
- Живая проверка: читающие команды отправлены в ядро. Каждое поле, которое оригинал читает из ответа, либо есть в ответе, либо читается с проверкой `ContainsKey`/`has`. Ошибки `status=6` — штатные ответы незарегистрированного ядра или ядра без авторизации сервисного меню.

| Команда | Тип | Оригинал (метод) | Порт | Ядро 4447 |
|---|---|---|---|---|
| `commons/closeFN` | запись | CloseFNDialog.btnOk_Click<br>CloseFNKzDialog.btnOk_Click | `forms/dialogs/CloseFNDialog.tsx:29` | — (запись, не вызывалась) |
| `commons/getAllRegistrations` | чтение | MainForm.LoadRegistrations | `forms/MainForm.tsx:394` | ✓ status=0 |
| `commons/getLicenseStatus` | чтение | MainForm.btnCheckLicense_Click | `forms/MainForm.tsx:312` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `commons/getNetworkConfig` | чтение | MainForm.LoadNetworkConfig | `forms/MainForm.tsx:320` | ✓ status=0 |
| `commons/getRESTData` | чтение | MainForm.LoadOPOSSettings<br>MainForm.LoadWindowsModuleSettings<br>RegistrationStep1Dialog.btnOk_Click | `forms/MainForm.tsx:622`<br>`forms/MainForm.tsx:840`<br>`forms/dialogs/RegistrationStep1Dialog.tsx:28` | status=6: Параметры username и password обязательны для первого/принуд |
| `commons/getRegistrationStatus` | чтение | MainForm.btnOPOSSetCurrentFmNumber_Click<br>MainForm.btnReceiveRegistrationStatus_Click<br>ServiceMenuDialog.btnForceCloseFN_Click | `forms/MainForm.tsx:238`<br>`forms/dialogs/ServiceMenu.tsx:30` | ✓ status=0 |
| `commons/printLastDocument` | запись | MainForm.btnPrintLastDocument_Click | `forms/MainForm.tsx:163` | — (запись, не вызывалась) |
| `commons/printLastZReport` | запись | MainForm.btnPrintLastZReport_Click | `forms/MainForm.tsx:164` | — (запись, не вызывалась) |
| `commons/printShiftTotalReport` | запись | MainForm.btnPrintShiftTotalsReport_Click | `forms/MainForm.tsx:168` | — (запись, не вызывалась) |
| `commons/printTotalsReport` | запись | MainForm.btnPrintTotalsReport_Click | `forms/MainForm.tsx:165` | — (запись, не вызывалась) |
| `commons/register` | запись | MainForm.btnRegisterViaCode_Click<br>RegistrationEsepDialog.btnOk_Click<br>RegistrationStep2Dialog.btnOk_Click | `forms/MainForm.tsx:130`<br>`forms/dialogs/RegistrationEsepDialog.tsx:46`<br>`forms/dialogs/RegistrationStep2Dialog.tsx:154` | — (запись, не вызывалась) |
| `commons/restart` | запись | MainForm.btnRestartService_Click<br>MainForm.mnuRestartHard_Click | `forms/MainForm.tsx:306`<br>`forms/MainForm.tsx:309` | — (запись, не вызывалась) |
| `commons/selfTest` | запись | CloseFNDialog.btnOk_Click<br>CloseFNKzDialog.btnOk_Click<br>EditLogoDialog.btnClear_Click<br>EditLogoDialog.btnUpload_Click<br>ForcedCloseFNDialog.btnOk_Click<br>ForcedCloseFNKzDialog.btnOk_Click<br>MainForm.btnTestPrint_Click | `forms/MainForm.tsx:135`<br>`forms/dialogs/CloseFNDialog.tsx:32`<br>`forms/dialogs/EditLogoDialog.tsx:117`<br>`forms/dialogs/EditLogoDialog.tsx:130`<br>`forms/dialogs/ForcedCloseFNDialog.tsx:64` | — (запись, не вызывалась) |
| `commons/setNetworkConfig` | запись | MainForm.btnSetOFDServer_Click | `forms/MainForm.tsx:337` | — (запись, не вызывалась) |
| `commons/updateRESTData` | запись | UpdateRESTDataDialog.btnOk_Click | `forms/dialogs/UpdateRESTDataDialog.tsx:25` | — (запись, не вызывалась) |
| `config/addOrEditSectionCounter` | запись | EditSectionCounterDialog.btnOk_Click | `forms/dialogs/EditSectionCounterDialog.tsx:47` | — (запись, не вызывалась) |
| `config/addUser` | запись | EditUserDialog.btnOk_Click | не перенесено: вкладка «Пользователи» (в оригинале всегда удаляется) | — (запись, не вызывалась) |
| `config/authService` | запись | MainForm.btnGetServiceInfo_MouseDown<br>MainForm.btnGetShiftState_MouseDown | `forms/MainForm.tsx:354` | — (запись, не вызывалась) |
| `config/checkForUpdates` | чтение | MainForm.btnCheckWindowsForUpdates_Click | `forms/MainForm.tsx:808` | ✓ status=0 |
| `config/clearBillQueue` | запись | QueueSettingsDialog.btnClearBillQueue_Click | `forms/dialogs/QueueSettingsDialog.tsx:59` | — (запись, не вызывалась) |
| `config/clearInternalBillQueue` | запись | InternalQueueSettingsDialog.btnClear_Click | `forms/dialogs/InternalQueueSettingsDialog.tsx:30` | — (запись, не вызывалась) |
| `config/clearLocalQueue` | запись | LocalQueueSettingsDialog.btnClearLocalQueue_Click | `forms/dialogs/LocalQueueSettingsDialog.tsx:36` | — (запись, не вызывалась) |
| `config/clearPaymentTransactions` | запись | MainForm.btnClearPaymentSystemTransactions_Click | `forms/MainForm.tsx:218` | — (запись, не вызывалась) |
| `config/clearPrinterQueue` | запись | MainForm.btnClearPrintQueue_Click | `forms/MainForm.tsx:149` | — (запись, не вызывалась) |
| `config/closeFNForced` | запись | ForcedCloseFNDialog.btnOk_Click<br>ForcedCloseFNKzDialog.btnOk_Click | `forms/dialogs/ForcedCloseFNDialog.tsx:61` | — (запись, не вызывалась) |
| `config/createBackup` | запись | MainForm.btnAndroidCreateBackup_Click<br>MainForm.btnCreateBackup_Click | `forms/MainForm.tsx:225`<br>`forms/MainForm.tsx:229` | — (запись, не вызывалась) |
| `config/deleteSectionCounter` | запись | MainForm.btnDeleteSectionCounter_Click | `forms/MainForm.tsx:184` | — (запись, не вызывалась) |
| `config/deleteUser` | запись | MainForm.btnDeleteUser_Click | не перенесено: вкладка «Пользователи» | — (запись, не вызывалась) |
| `config/enablePrinterQueue` | запись | MainForm.btnRestartPrintQueue_Click | `forms/MainForm.tsx:145` | — (запись, не вызывалась) |
| `config/getCoreInfo` | чтение | ConnectForm.btnConnect_Click<br>MainForm.LoadCoreInfo<br>MainForm.btnGetServiceInfo_Click<br>RestoreBackupDialog.btnOk_Click | `forms/ConnectForm.tsx:83`<br>`forms/MainForm.tsx:363`<br>`forms/dialogs/RestoreBackupDialog.tsx:29` | ✓ status=0 |
| `config/getCoreSettings` | чтение | MainForm.LoadAndroidCoreSettings<br>MainForm.LoadWindowsCoreSettings | `forms/MainForm.tsx:582` | ✓ status=0 |
| `config/getDocumentSettings` | чтение | QueueSettingsDialog.LoadDocumentSettings | `forms/dialogs/QueueSettingsDialog.tsx:27` | ✓ status=0 |
| `config/getExternalSmartCardReaders` | чтение | MainForm.LoadExternalSmartCardReaders | `forms/MainForm.tsx:541` | ✓ status=0 |
| `config/getIntegrationSettings` | чтение | IntegrationsEditorDialog.LoadIntegrationSettings | `forms/dialogs/IntegrationsEditorDialog.tsx:21` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getInternalDocumentSettings` | чтение | InternalQueueSettingsDialog.PasswordDialog_Load | `forms/dialogs/InternalQueueSettingsDialog.tsx:12` | status=6: Вы не авторизованы |
| `config/getLocalQueueParameters` | чтение | LocalQueueSettingsDialog.LoadSettings | `forms/dialogs/LocalQueueSettingsDialog.tsx:22` | status=6: Вы не авторизованы |
| `config/getLogs` | чтение | LogsDialog.RefreshLogs | `forms/dialogs/LogsDialog.tsx:11` | status=6: Вы не авторизованы |
| `config/getModuleSettings` | чтение | MainForm.LoadAndroidModuleSettings<br>MainForm.LoadWindowsModuleSettings | `forms/MainForm.tsx:611`<br>`forms/MainForm.tsx:653` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getOverrideSettings` | чтение | OverrideSettingsDialog.LoadSettings | `forms/dialogs/OverrideSettingsDialog.tsx:45` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getOverrideTaxRates` | чтение | OverrideSettingsDialog.LoadSettings | `forms/dialogs/OverrideSettingsDialog.tsx:32` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getPaymentSettings` | чтение | MainForm.LoadPaymentSettings | `forms/MainForm.tsx:681` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getPrinters` | чтение | MainForm.LoadPrinters | `forms/MainForm.tsx:412` | ✓ status=0 |
| `config/getQueueDocument` | чтение | DocumentEditorDialog.LoadDocument | `forms/dialogs/DocumentEditorDialog.tsx:138` | status=6: Вы не авторизованы |
| `config/getQueueDocuments` | чтение | DocumentEditorDialog.LoadDocuments | `forms/dialogs/DocumentEditorDialog.tsx:129` | status=6: Вы не авторизованы |
| `config/getSectionCounters` | чтение | MainForm.LoadSectionCounters | `forms/MainForm.tsx:569` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getServiceSettings` | чтение | MainForm.LoadAndroidServiceSettings<br>MainForm.LoadWindowsServiceSettings | `forms/MainForm.tsx:783`<br>`forms/MainForm.tsx:818` | ✓ status=0 |
| `config/getSmartCards` | чтение | MainForm.LoadSmartCardsData | `forms/MainForm.tsx:520` | ✓ status=0 |
| `config/getTaxRates` | чтение | MainForm.LoadTaxRates | `forms/MainForm.tsx:876` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/getUsbDevices` | чтение | PayMobControl.SetConfig | `controls/payments/controls.tsx:282` | status=6: libusb-1.0 library not found.  This is often an indication t |
| `config/getUsers` | чтение | MainForm.LoadUsers | не перенесено: вкладка «Пользователи» | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/printTemplatesREST` | запись | TemplateEditorDialog.LoadTemplate<br>TemplateEditorDialog.LoadTemplates<br>TemplateEditorDialog.SaveTemplate<br>TemplateEditorDialog.btnCreate_Click<br>TemplateEditorDialog.btnDelete_Click | `forms/dialogs/TemplateEditorDialog.tsx:111`<br>`forms/dialogs/TemplateEditorDialog.tsx:123`<br>`forms/dialogs/TemplateEditorDialog.tsx:46`<br>`forms/dialogs/TemplateEditorDialog.tsx:58`<br>`forms/dialogs/TemplateEditorDialog.tsx:74` | ✓ status=0 |
| `config/queryPrinterData` | чтение | MainForm.LoadPrinters<br>MainForm.btnEditLogo_Click<br>MainForm.btnPrinterFont_Click | `forms/MainForm.tsx:442`<br>`forms/MainForm.tsx:499`<br>`forms/MainForm.tsx:504` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `config/restoreBackup` | запись | RestoreBackupDialog.btnOk_Click | `forms/dialogs/RestoreBackupDialog.tsx:24` | — (запись, не вызывалась) |
| `config/serviceUpdate` | запись | MainForm.btnCheckWindowsForUpdates_Click | `forms/MainForm.tsx:813` | — (запись, не вызывалась) |
| `config/setCoreSettings` | запись | MainForm.btnSetAndroidCoreSettings_Click<br>MainForm.btnSetWindowsCoreSettings_Click | `forms/MainForm.tsx:604` | — (запись, не вызывалась) |
| `config/setDocumentSettings` | запись | QueueSettingsDialog.btnSetDocumentSettings_Click | `forms/dialogs/QueueSettingsDialog.tsx:82` | — (запись, не вызывалась) |
| `config/setExternalSmartCardReaders` | запись | MainForm.btnSaveExternalSmartCards_Click | `forms/MainForm.tsx:555` | — (запись, не вызывалась) |
| `config/setIntegrationSettings` | запись | IntegrationsEditorDialog.SaveIntegrationSettings | `forms/dialogs/IntegrationsEditorDialog.tsx:35` | — (запись, не вызывалась) |
| `config/setInternalDocumentSettings` | запись | InternalQueueSettingsDialog.btnOk_Click | `forms/dialogs/InternalQueueSettingsDialog.tsx:25` | — (запись, не вызывалась) |
| `config/setLocalQueueParameters` | запись | LocalQueueSettingsDialog.btnSave_Click | `forms/dialogs/LocalQueueSettingsDialog.tsx:30` | — (запись, не вызывалась) |
| `config/setModuleSettings` | запись | MainForm.btnSetAndroidModuleSettings_Click<br>MainForm.btnSetWindowsModuleSettings_Click | `forms/MainForm.tsx:649`<br>`forms/MainForm.tsx:672` | — (запись, не вызывалась) |
| `config/setOverrideSettings` | запись | OverrideSettingsDialog.btnSave_Click | `forms/dialogs/OverrideSettingsDialog.tsx:65` | — (запись, не вызывалась) |
| `config/setOverrideTaxRates` | запись | OverrideSettingsDialog.btnSave_Click | `forms/dialogs/OverrideSettingsDialog.tsx:64` | — (запись, не вызывалась) |
| `config/setPaymentSettings` | запись | MainForm.SavePaymentSettings | `forms/MainForm.tsx:695` | — (запись, не вызывалась) |
| `config/setServiceSettings` | запись | MainForm.btnSetAndroidServiceSettings_Click<br>MainForm.btnSetWindowsServiceSettings_Click | `forms/MainForm.tsx:794`<br>`forms/MainForm.tsx:826` | — (запись, не вызывалась) |
| `config/setupPrinter` | запись | MainForm.SavePrinterSettings | `forms/MainForm.tsx:458` | — (запись, не вызывалась) |
| `config/setupSmartCard` | запись | MainForm.btnSetSmartCard_Click | `forms/MainForm.tsx:548` | — (запись, не вызывалась) |
| `config/synchronizeTime` | запись | MainForm.btnSynchronizeNTP_Click | `forms/MainForm.tsx:197` | — (запись, не вызывалась) |
| `config/testPinCode` | запись | ServiceMenuDialog2.btnTestPinCode_Click | `forms/dialogs/ServiceMenu.tsx:49` | — (запись, не вызывалась) |
| `config/testQueueLoad` | запись | LocalQueueSettingsDialog.btnTestLoad_Click<br>MainForm.btnLoadTesting_Click | `forms/dialogs/LocalQueueSettingsDialog.tsx:33` | — (запись, не вызывалась) |
| `config/updateUser` | запись | EditUserDialog.btnOk_Click | не перенесено: вкладка «Пользователи» | — (запись, не вызывалась) |
| `config/uploadCustomUpdate` | запись | UploadUpdateDialog.btnOk_Click | `forms/dialogs/UploadUpdateDialog.tsx:51` | — (запись, не вызывалась) |
| `config/uploadPrinterLogo` | запись | EditLogoDialog.btnClear_Click<br>EditLogoDialog.btnUpload_Click | `forms/dialogs/EditLogoDialog.tsx:112`<br>`forms/dialogs/EditLogoDialog.tsx:124` | — (запись, не вызывалась) |
| `config/uploadQueueDocument` | запись | DocumentEditorDialog.btnDelete_Click<br>DocumentEditorDialog.btnSave_Click | `forms/dialogs/DocumentEditorDialog.tsx:106`<br>`forms/dialogs/DocumentEditorDialog.tsx:113` | — (запись, не вызывалась) |
| `shifts/closeDay` | запись | CloseShiftDialog.btnOk_Click<br>CloseShiftKzDialog.btnOk_Click | `forms/dialogs/CloseShiftDialog.tsx:20` | — (запись, не вызывалась) |
| `shifts/getDayState` | чтение | MainForm.btnGetShiftState_Click | `forms/MainForm.tsx:312` | status=6: ККМ не зарегистрирована, вызовите метод регистрации |
| `shifts/printXReport` | запись | MainForm.btnPrintXReport_Click | `forms/MainForm.tsx:162` | — (запись, не вызывалась) |
