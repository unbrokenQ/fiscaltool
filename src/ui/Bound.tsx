import * as React from "react";
import { FormBody, type FormModel, type FormSpec } from "./form";

/** Подписка на модель формы: перерисовывает разметку при изменении любого контрола. */
export function Bound({ f, controls }: { f: FormModel; controls?: FormSpec["controls"] }) {
  React.useSyncExternalStore(f.subscribe, f.snapshot);
  return <FormBody f={f} controls={controls} />;
}
