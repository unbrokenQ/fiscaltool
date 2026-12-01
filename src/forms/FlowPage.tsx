import { FlowControl } from "@/ui/FlowControl";
import { FlowFields } from "@/ui/FlowFields";
import { Card, PageHeader } from "@/ui/PageHeader";
import { display, type FormModel, type Spec } from "@/ui/form";

const isPrimary = (s: Spec) => s.type === "Button" && /^Установить$/.test(s.text ?? "");

/**
 * Раздел из разметки WinForms в виде страницы: верхняя панель кнопок уходит в заголовок
 * («Установить» — главное действие, последним), остальное строками сетки «подпись — поле».
 */
export function FlowPage({ form, page }: { form: FormModel; page: Spec }) {
  const children = page.children ?? [];
  const top = children.filter((s) => s.type === "Button" && s.y < 20);
  const actions = [...top.filter((s) => !isPrimary(s)), ...top.filter(isPrimary)];
  const rest = children.filter((s) => !top.includes(s));
  const hasTable = rest.some((s) => s.type === "DataGridView" || (s.h > 60 && s.type === "TextBox"));
  const fields = <FlowFields f={form} controls={rest} standalone className={hasTable ? undefined : "p-4"} />;
  return (
    <div className="flex h-full min-w-0 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-4">
      <PageHeader title={display(page.text)}>
        {actions.map((s) => <FlowControl key={s.name} form={form} name={s.name} fit tone={isPrimary(s) ? "primary" : undefined} />)}
      </PageHeader>
      {hasTable
        ? <div className="min-h-0 flex-1">{fields}</div>
        : <Card className="max-w-2xl">{fields}</Card>}
    </div>
  );
}
