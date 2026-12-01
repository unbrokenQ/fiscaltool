import * as React from "react";
import { Bound } from "@/ui/Bound";
import { DialogHost, ProgressHost, closeAllDialogs } from "@/ui/host";
import { RequestHelper } from "@/lib/api";
import { win } from "@/lib/native";
import { ConnectForm, type CoreInfo } from "@/forms/ConnectForm";
import { MainForm } from "@/forms/MainForm";
import { MainFormView } from "@/forms/MainFormView";
import { TitleBar } from "./TitleBar";

const MAIN_TITLE = "Конфигуратор фискального сервиса";

/** Пауза, чтобы WebView успел отрисовать готовую форму. requestAnimationFrame не годится: в скрытом окне он не срабатывает. */
const afterPaint = () => new Promise<void>((r) => setTimeout(r, 40));

function ConnectView({ form }: { form: ConnectForm }) {
  React.useEffect(() => {
    const s = form.f.spec;
    void (async () => {
      await win.setTitle(form.f.title);
      await win.fitClient(s.width, s.height);
      await afterPaint();
      await win.show();
      await form.onLoad();
    })();
  }, [form]);
  return (
    <div className="relative h-full"
      onKeyDown={(e) => {
        // AcceptButton = btnConnect
        const t = e.target as HTMLElement;
        if (e.key === "Enter" && !t.closest("[role=listbox]") && t.tagName !== "BUTTON") { e.preventDefault(); void form.btnConnect_Click(); }
      }}>
      <Bound f={form.f} />
    </div>
  );
}

function MainView({ form }: { form: MainForm }) {
  React.useEffect(() => {
    void win.fitClient(form.f.spec.width, form.f.height);
    void win.setTitle(form.f.title || MAIN_TITLE);
  }, [form]);
  return <div className="relative h-full"><MainFormView form={form} /></div>;
}

type Phase = { kind: "connect"; form: ConnectForm } | { kind: "main"; form: MainForm };

export function App() {
  const [phase, setPhase] = React.useState<Phase | null>(null);

  const showConnect = React.useCallback(async () => {
    const form: ConnectForm = new ConnectForm((info: CoreInfo) => setPhase({ kind: "main", form: new MainForm(info, restart) }));
    await form.prepare(); // поля заполнены до первого кадра
    setPhase({ kind: "connect", form });
  }, []);

  // Application.Restart(): закрыть все окна, сбросить сессию и вернуться к окну подключения.
  function restart() {
    closeAllDialogs();
    RequestHelper.setAuthToken(null);
    void showConnect();
  }

  React.useEffect(() => { void showConnect(); }, [showConnect]);

  if (!phase) return null;
  const title = phase.kind === "connect" ? phase.form.f.title : (phase.form.f.title || MAIN_TITLE);
  return (
    <div className="flex h-full flex-col bg-[var(--app-panel)]">
      <TitleBar title={title} />
      <div className="relative min-h-0 flex-1">
        {phase.kind === "connect" ? <ConnectView key="c" form={phase.form} /> : <MainView key="m" form={phase.form} />}
      </div>
      <DialogHost />
      {/* На форме подключения правый нижний угол занят кнопкой «Соединение» — статус слева, только во время запроса. */}
      {phase.kind === "connect" ? <ProgressHost corner="left" idleText={null} /> : <ProgressHost />}
    </div>
  );
}
