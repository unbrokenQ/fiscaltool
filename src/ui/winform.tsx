import * as React from "react";
import { devlog } from "@/lib/devlog";
import { TITLEBAR_HEIGHT, win } from "@/lib/native";
import { FormBody, FormModel, type FormSpec, type Handlers, type Ctl } from "./form";
import { openDialog } from "./host";
import { Win } from "./window";

/** Подписка на модель формы: перерисовывает разметку при изменении любого контрола. */
export function Bound({ f, controls }: { f: FormModel; controls?: FormSpec["controls"] }) {
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  return <FormBody f={f} controls={controls} />;
}

function Frame({ dlg }: { dlg: WinDialog<any> }) {
  const f = dlg.f;
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  React.useEffect(() => { Promise.resolve(dlg.onLoad()).catch((e) => console.error(e)); }, [dlg]);
  const accept = f.spec.accept;
  return (
    <Win title={f.title} width={f.spec.width} height={f.height}
      onAccept={accept ? () => { if (f.c[accept].enabled && f.c[accept].visible) f.fire(accept, "Click"); } : undefined}
      onClose={() => dlg.close(null)}>
      <FormBody f={f} />
    </Win>
  );
}

/** Базовый класс модального окна (Form + ShowDialog). DialogResult.OK ⇔ close(result ≠ null). */
export abstract class WinDialog<R = true> {
  readonly f: FormModel;
  readonly c: Record<string, Ctl>;
  private closer: ((v: R | null) => void) | null = null;
  constructor(spec: FormSpec) {
    this.f = new FormModel(spec);
    this.c = this.f.c;
    this.f.handlers = this.handlers();
  }
  protected abstract handlers(): Handlers;
  onLoad(): unknown { return undefined; }
  get text() { return this.f.title; }
  set text(v: string) { this.f.title = v; }
  showDialog(): Promise<R | null> {
    devlog.dialog("open", `${this.f.spec.name} «${this.f.title}»`);
    // Рамка диалога: заголовок 32px + поля 12px с каждой стороны; плюс заголовок главного окна.
    const grown = win.growTo(this.f.spec.width + 24, this.f.spec.height + 32 + 24 + TITLEBAR_HEIGHT);
    return openDialog<R>((close) => { this.closer = close; return <Frame dlg={this} />; })
      .then(async (r) => { devlog.dialog("close", this.f.spec.name, r); await (await grown)(); return r; });
  }
  close(result: R | null = null) { this.closer?.(result); }
}

/** UserControl: модель + вид, встраивается в Panel через ctl.content = uc.view. */
export abstract class UserCtl {
  readonly f: FormModel;
  readonly c: Record<string, Ctl>;
  constructor(spec: FormSpec) {
    this.f = new FormModel(spec);
    this.c = this.f.c;
    this.f.handlers = this.handlers();
  }
  protected handlers(): Handlers { return {}; }
  get height() { return this.f.spec.height; }
  get view(): React.ReactNode { return <div className="absolute inset-0"><Bound f={this.f} /></div>; }
}
