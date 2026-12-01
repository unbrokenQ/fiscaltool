import { FlowControl } from "@/ui/FlowControl";
import { PageHeader } from "@/ui/PageHeader";
import type { FormModel } from "@/ui/form";

const fields = [
  ["label26", "txtPaymentNames"],
  ["label27", "txtPaymentTimeoutInSeconds"],
  ["label22", "txtPaymentSystemTitle"],
] as const;
const options = ["chkPaymentRefundsDisabled", "chkUseIconInQr", "chkSendToServer"];

export function PaymentSystemsTab({ form }: { form: FormModel }) {
  const c = form.c;
  return (
    <div className="flex h-full min-w-0 flex-col gap-4 px-4 pt-2 pb-4">
      <PageHeader title="Платёжные системы">
        <FlowControl form={form} name="btnLoadPaymentSystems" fit />
        <FlowControl form={form} name="btnSetPaymentSystems" fit tone="primary" />
      </PageHeader>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(160px,220px)_minmax(0,1fr)] gap-4">
        <div className="flex min-h-0 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {["btnAddPaymentSystem", "btnDeletePaymentSystem", "btnExportPaymentSystems"].map((name) =>
              <FlowControl key={name} form={form} name={name} size="small" fit />)}
          </div>
          <FlowControl form={form} name="lstPaymentSystems" size="fill" className="min-h-0 flex-1" />
        </div>
        <section data-ctl={`${form.id}:pnlPaymentSystem`} aria-label="Параметры платёжной системы"
          className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto rounded-lg border border-(--ui-border) bg-(--ui-background) p-4">
          <div className="flex items-center justify-between gap-3">
            <FlowControl form={form} name="chkPaymentSystemEnabled" size="row" className="w-40" />
            <FlowControl form={form} name="btnClearPaymentSystemTransactions" size="small" fit />
          </div>
          <div className="grid max-w-lg grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3">
            {fields.map(([label, name]) => [
              <span key={label} className="text-ui-body text-(--ui-muted-foreground)">{c[label].text}</span>,
              <FlowControl key={name} form={form} name={name}
                className={name === "txtPaymentTimeoutInSeconds" ? "w-36" : undefined} />,
            ])}
            <div className="col-span-2 flex flex-col gap-3 py-1">
              {options.map((name) => <FlowControl key={name} form={form} name={name} size="row" />)}
            </div>
            {c.pnlPaymentControl.content && <>
              <div role="separator" className="col-span-2 my-1 border-t border-(--ui-border)" />
              {c.pnlPaymentControl.content}
            </>}
          </div>
        </section>
      </div>
    </div>
  );
}
