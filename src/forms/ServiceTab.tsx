import { FlowControl } from "@/ui/FlowControl";
import { JsonView } from "@/ui/JsonView";
import { Card, PageHeader } from "@/ui/PageHeader";
import { fieldLabel } from "@/ui/FlowFields";
import type { FormModel } from "@/ui/form";

const queries = ["btnGetServiceInfo", "btnReceiveRegistrationStatus", "btnCheckLicense", "btnGetNetworkInfo", "btnGetShiftState"];

/** «Сервис»: контекст (ФМ) в заголовке, запросы списком, ОФД отдельно, опасные действия в красной карточке. */
export function ServiceTab({ form }: { form: FormModel }) {
  const c = form.c;
  return (
    <div className="flex h-full min-w-0 flex-col gap-4 px-4 pt-2 pb-4">
      <PageHeader title="Сервис">
        <span className="text-ui-body text-(--ui-muted-foreground)">{fieldLabel(c.label7.text)}</span>
        <FlowControl form={form} name="cmbFmNumber" className="w-52" />
        <FlowControl form={form} name="btnRefreshFM" fit />
      </PageHeader>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 max-[720px]:grid-cols-1">
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          <Card title="Запросы">
            <div className="mt-2 divide-y divide-(--ui-border) overflow-hidden rounded-b-lg border-t border-(--ui-border)">
              {queries.map((name) => <FlowControl key={name} form={form} name={name} tone="row" />)}
            </div>
          </Card>
          <Card title={fieldLabel(c.label4.text)}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 pt-2 pb-3">
              <FlowControl form={form} name="cmbOFDServer" />
              <FlowControl form={form} name="btnSetOFDServer" fit />
            </div>
          </Card>
          <Card tone="danger" title="Смена и сервис">
            <div className="flex flex-wrap gap-2 px-4 pt-2 pb-3">
              <FlowControl form={form} name="btnCloseShift" fit tone="danger" />
              <FlowControl form={form} name="btnRestartService" fit tone="danger" />
            </div>
          </Card>
        </div>
        <JsonView text={c.txtStatus.text} style={{ minHeight: 0, minWidth: 0 }} controlId={`${form.id}:txtStatus`} />
      </div>
    </div>
  );
}
