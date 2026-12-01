import * as React from "react";
import { FormBody } from "@/ui/form";
import { showError } from "@/ui/window";
import type { MainForm } from "./MainForm";
import { MainFormTabs } from "./MainFormTabs";

/** Вид главного окна: шапка, боковой список вкладок (lstTabs) и текущая TabPage. */
export function MainFormView({ form }: { form: MainForm }) {
  const f = form.f;
  const spec = f.spec;
  const tabControl = spec.controls.find((control) => control.type === "TabControl")!;
  const tabList = spec.controls.find((control) => control.name === "lstTabs")!;
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  React.useEffect(() => { form.load().catch((e) => showError(e)); return () => form.dispose(); }, [form]);
  return (
    <>
      <FormBody f={f} controls={spec.controls.filter((c) => c !== tabControl && c !== tabList)} />
      <MainFormTabs form={form} layout={tabList} panelLeft={tabControl.x + 4} panelTop={tabControl.y + 5} />
    </>
  );
}
