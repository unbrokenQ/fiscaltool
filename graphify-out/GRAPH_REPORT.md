# Graph Report - FiscalConfigurationApp_Tauri  (2026-11-29)

## Corpus Check
- 149 files · ~48,113 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .ico 1, .css 1)

## Summary
- 997 nodes · 2636 edges · 52 communities (34 shown, 18 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- MainForm
- controls.tsx
- App.tsx
- DocumentEditorDialog.tsx
- J
- Ctl
- UserCtl
- form.tsx
- package.json
- Integration
- specs.ts
- MainForm.tsx
- devDependencies
- PasswordDialog
- compilerOptions
- req
- opos.rs
- askYesNo
- tauri.conf.json
- compilerOptions
- MkassaControl
- smoke.ts
- makeRequest
- .handlers
- uriToString
- gen_layouts.py
- count
- RegistrationStep2Dialog.tsx
- vite.config.ts
- EditLogoDialog.tsx
- json.ts
- DemirQrControl
- OptimaControl
- AddPaymentSystemDialog.tsx
- LogsDialog.tsx
- .loadDocumentSettings
- scripts
- default.json
- ActivationCodeDialog
- TaxRate
- SelectPrinterFontsDialog
- app.rs
- settings.rs
- tsconfig.json
- fiscal-configuration-app
- @tauri-apps/api
- CloseShiftDialog

## God Nodes (most connected - your core abstractions)
1. `makeRequest()` - 94 edges
2. `J` - 93 edges
3. `MainForm` - 76 edges
4. `showError()` - 69 edges
5. `WinDialog` - 63 edges
6. `getString()` - 62 edges
7. `has()` - 55 edges
8. `Ctl` - 45 edges
9. `FormSpec` - 38 edges
10. `getBool()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `Аудит API: оригинал ↔ порт` --references--> `makeRequest()`  [INFERRED]
  docs/API_AUDIT.md → src/lib/api.ts
- `Как устроено` --references--> `MainForm`  [INFERRED]
  README.md → src/forms/MainForm.tsx
- `Как устроено` --references--> `ConnectForm`  [INFERRED]
  README.md → src/forms/ConnectForm.tsx
- `Как устроено` --references--> `WinDialog`  [INFERRED]
  README.md → src/ui/winform.tsx
- `Как устроено` --references--> `UserCtl`  [INFERRED]
  README.md → src/ui/winform.tsx

## Import Cycles
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/UpdateRESTDataDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/CloseFNDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/RegistrationEsepDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/EditSectionCounterDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/IntegrationsEditorDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/SelectPrinterFontsDialog.tsx -> src/forms/MainForm.tsx`
- 2-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/OverrideSettingsDialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/ForcedCloseFNDialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/QueueSettingsDialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/RegistrationStep1Dialog.tsx -> src/forms/dialogs/RegistrationStep2Dialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/RestoreBackupDialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/LocalQueueSettingsDialog.tsx -> src/forms/MainForm.tsx`
- 3-file cycle: `src/forms/MainForm.tsx -> src/forms/dialogs/ServiceMenu.tsx -> src/forms/dialogs/DocumentEditorDialog.tsx -> src/forms/MainForm.tsx`

## Communities (52 total, 18 thin omitted)

### Community 0 - "MainForm"
Cohesion: 0.12
Nodes (3): MainForm, stripStatus(), toJsonText()

### Community 1 - "controls.tsx"
Cohesion: 0.06
Nodes (15): AccountKeyControl, AndroidPosSoftControl, ArcusControl, BasePaymentControl, EldikQrControl, getPaymentControl(), Kv, MinuControl (+7 more)

### Community 2 - "App.tsx"
Cohesion: 0.07
Nodes (38): App(), makeConnect(), restart(), ConnectView(), MainView(), Phase, TitleBar(), ConnectForm (+30 more)

### Community 3 - "DocumentEditorDialog.tsx"
Cohesion: 0.07
Nodes (30): Commit, DocumentEditorDialog, FieldEditor(), fmtDate(), pad(), parseDate(), base64ToBytes(), bigToBytes() (+22 more)

### Community 4 - "J"
Cohesion: 0.17
Nodes (8): count(), VendotekControl, getArray(), getDecimal(), getInt(), getString(), has(), J

### Community 5 - "Ctl"
Cohesion: 0.06
Nodes (11): Dev-логирование, FiscalConfigurationApp — Tauri 2 (React 19 + Vite + TypeScript + Vercel UI SDK), Запуск (bun), Как устроено, Намеренные отличия от оригинала, Подпись релиза (Authenticode), Смоук-тест против живого ядра, PaymentSystem (+3 more)

### Community 6 - "UserCtl"
Cohesion: 0.07
Nodes (16): AtolPrinterControl, BluetoothPrinterControl, createPrinterControl(), cutName(), EscGraphicTextControl, EscPosPrinterControl, IPrinterControl, names() (+8 more)

### Community 7 - "form.tsx"
Cohesion: 0.08
Nodes (46): react, @ui-sdk/react, ErrorBoundary, devlog, emit(), flush(), history, Kind (+38 more)

### Community 8 - "package.json"
Cohesion: 0.10
Nodes (21): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^0.468.0, react@19, react-dom@19, tailwind-merge@^2.6.0, @tauri-apps/plugin-dialog@^2.8.4 (+13 more)

### Community 9 - "Integration"
Cohesion: 0.10
Nodes (8): BaseIntegrationControl, getIntegrationControl(), GoodooControl, Integration, MoySkladControl, SnkTerminalControl, AddIntegrationDialog, IntegrationsEditorDialog

### Community 11 - "MainForm.tsx"
Cohesion: 0.08
Nodes (19): CloseFNDialog, EditSectionCounterDialog, Kv, ForcedCloseFNDialog, RegistrationEsepDialog, RegistrationStep1Dialog, UpdateRESTDataDialog, Kv (+11 more)

### Community 12 - "devDependencies"
Cohesion: 0.13
Nodes (20): devDependencies, tailwindcss@4, @tailwindcss/vite@4, @tauri-apps/cli@~2.12.6, @types/node@^26.6.11, @types/react@19, @types/react-dom@19, typescript@^5.7.2 (+12 more)

### Community 13 - "PasswordDialog"
Cohesion: 0.22
Nodes (3): PasswordDialog, ServiceMenuDialog, ServiceMenuDialog2

### Community 14 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+13 more)

### Community 15 - "req"
Cohesion: 0.33
Nodes (4): cutIndex(), req(), vBool(), vInt()

### Community 16 - "opos.rs"
Cohesion: 0.14
Nodes (8): discover_cores(), DiscoveredCore, OPOS_KEY, OPOS_PROGID, opos_read(), opos_write(), OposConfig, read_any()

### Community 17 - "askYesNo"
Cohesion: 0.13
Nodes (6): InternalQueueSettingsDialog, LocalQueueSettingsDialog, RestoreBackupDialog, thenOpen(), askYesNo(), messageBox()

### Community 18 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 19 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+9 more)

### Community 20 - "MkassaControl"
Cohesion: 0.22
Nodes (3): MkassaControl, OptimaQr2Control, parseLong()

### Community 21 - "smoke.ts"
Cohesion: 0.19
Nodes (12): layoutIssues(), check(), closeDialogs(), drain(), fail(), names, notes, pause() (+4 more)

### Community 22 - "makeRequest"
Cohesion: 0.15
Nodes (8): Аудит API: оригинал ↔ порт, sleep(), fmNumberProvider(), makeRequest(), timeToString(), showError(), showInfo(), walkError()

### Community 23 - ".handlers"
Cohesion: 0.15
Nodes (4): InputDialog, checkXml(), PrintTemplateDTO, TemplateEditorDialog

### Community 24 - "uriToString"
Cohesion: 0.10
Nodes (6): RKeeperControl, KozenControl, NewCasControl, PayMobWebControl, SlipControl, uriToString()

### Community 25 - "gen_layouts.py"
Cohesion: 0.17
Nodes (9): args_span(), collect(), enclosing(), methods_cs(), methods_ts(), lit(), parse(), node() (+1 more)

### Community 26 - "count"
Cohesion: 0.09
Nodes (6): AndroidPayMobControl, count(), CPosControl, MinuQrControl, MkassaQrControl, SlkPaymentControl

### Community 27 - "RegistrationStep2Dialog.tsx"
Cohesion: 0.22
Nodes (6): checkedKeys(), Kv, kv(), RegistrationStep2Dialog, selectByKey(), isWindowsOrLinux()

### Community 28 - "vite.config.ts"
Cohesion: 0.36
Nodes (4): @vitejs/plugin-react@^4.3.4, vite, @vitejs/plugin-react, devlogPlugin()

### Community 29 - "EditLogoDialog.tsx"
Cohesion: 0.11
Nodes (16): @tauri-apps/plugin-dialog, Bmp, EditLogoDialog, loadBitmap(), saveBitmap(), UploadUpdateDialog, bytesToBase64(), fileSize() (+8 more)

### Community 30 - "json.ts"
Cohesion: 0.15
Nodes (9): codeOf(), OverrideSettingsDialog, selectCode(), deepClone(), getBool(), getObject(), missing(), parseTime() (+1 more)

### Community 34 - "AddPaymentSystemDialog.tsx"
Cohesion: 0.29
Nodes (3): AddPaymentSystemDialog, ANDROID, ordinal()

### Community 37 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, e2e, preview, tauri

### Community 38 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 50 - "@tauri-apps/api"
Cohesion: 0.67
Nodes (3): @tauri-apps/api@~2.12.5, @tauri-apps/api, currentWindow()

## Knowledge Gaps
- **1 isolated node(s):** `fiscal-configuration-app`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 346 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `J` connect `J` to `DemirQrControl`, `controls.tsx`, `OptimaControl`, `DocumentEditorDialog.tsx`, `MainForm`, `Ctl`, `UserCtl`, `TaxRate`, `Integration`, `MainForm.tsx`, `req`, `MkassaControl`, `.handlers`, `uriToString`, `count`, `RegistrationStep2Dialog.tsx`, `EditLogoDialog.tsx`, `json.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **What connects `fiscal-configuration-app` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `MainForm` be split into smaller, more focused modules?**
  _Cohesion score 0.12233285917496443 - nodes in this community are weakly interconnected._
- **Why does `react` connect `form.tsx` to `App.tsx`, `DocumentEditorDialog.tsx`, `package.json`, `MainForm.tsx`, `devDependencies`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `controls.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06205673758865248 - nodes in this community are weakly interconnected._
- **Why does `makeRequest()` connect `makeRequest` to `MainForm`, `controls.tsx`, `App.tsx`, `DocumentEditorDialog.tsx`, `J`, `LogsDialog.tsx`, `.loadDocumentSettings`, `package.json`, `Integration`, `MainForm.tsx`, `PasswordDialog`, `askYesNo`, `.handlers`, `RegistrationStep2Dialog.tsx`, `EditLogoDialog.tsx`, `json.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06599326599326599 - nodes in this community are weakly interconnected._