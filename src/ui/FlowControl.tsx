import { Control, type FormModel } from "./form";
import type { ButtonTone } from "./FormControls";
import { cn } from "@/lib/utils";

const sizes = {
  small: "h-control-sm",
  medium: "h-control",
  large: "h-control-lg",
  row: "h-5",
  fill: "h-full",
};

/**
 * Контрол из разметки WinForms в потоке flex/grid. Размер задаёт обёртка, координаты не используются.
 * `fit` — ширина по содержимому (кнопки, флажки), иначе контрол растягивается на ширину обёртки.
 */
export function FlowControl({ form, name, size = "medium", fit, tone, className }: {
  form: FormModel;
  name: string;
  size?: keyof typeof sizes;
  fit?: boolean;
  tone?: ButtonTone;
  className?: string;
}) {
  const field = form.c[name];
  if (!field.visible) return null;
  return (
    <div className={cn("relative min-w-0", sizes[size], className)}>
      <Control f={form} s={{ ...field.spec, font: undefined }}
        layout={{ x: 0, y: 0, w: fit ? undefined : "100%", h: "100%", flow: true, tone }} />
    </div>
  );
}
