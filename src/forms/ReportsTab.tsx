import { Button } from "@ui-sdk/react/button";
import { DateInput } from "@ui-sdk/react/date-input";
import type { FormModel } from "@/ui/form";
import { Card, PageHeader } from "@/ui/PageHeader";

const reportActions = [
  "btnPrintXReport",
  "btnPrintLastDocument",
  "btnPrintLastZReport",
  "btnPrintTotalsReport",
];

function ReportButton({ f, name, wide = true }: { f: FormModel; name: string; wide?: boolean }) {
  const control = f.c[name];
  if (!control.visible) return null;

  return (
    <Button
      type="button"
      data-ctl={`${f.id}:${name}`}
      className={wide ? "btn-row h-auto min-h-control py-1.5 text-ui-body whitespace-normal" : "h-control px-3 text-ui-body"}
      title={control.text}
      disabled={!control.enabled}
      onMouseDown={(event) => f.fire(name, "MouseDown", event)}
      onMouseLeave={(event) => f.fire(name, "MouseLeave", event)}
      onClick={() => f.fire(name, "Click")}
    >
      {control.text}
    </Button>
  );
}

function ReportDate({ f, name, labelName }: {
  f: FormModel;
  name: string;
  labelName: string;
}) {
  const control = f.c[name];
  const label = f.c[labelName];
  const labelId = `${f.id}-${labelName}`;

  return (
    <>
      <span id={labelId} className="text-ui-body text-(--ui-muted-foreground)" style={label.style}>
        {label.visible && label.text}
      </span>
      {control.visible ? (
        <DateInput
          data-ctl={`${f.id}:${name}`}
          aria-labelledby={label.visible ? labelId : undefined}
          aria-label={label.visible ? undefined : name}
          value={control.date}
          disabled={!control.enabled || !f.c.grpDateReports.enabled}
          onValueChange={(value) => {
            if (value) control.date = value;
          }}
          className="h-control w-full min-w-0 px-3 text-ui-input"
        />
      ) : <span />}
    </>
  );
}

export function ReportsTab({ f }: { f: FormModel }) {
  const dateGroup = f.c.grpDateReports;

  return (
    <div className="flex h-full min-w-0 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-4">
      <PageHeader title="Отчёты" />
      <Card title="Печать" className="max-w-xl">
        <div className="mt-2 divide-y divide-(--ui-border) overflow-hidden rounded-b-lg border-t border-(--ui-border)">
          {reportActions.map((name) => <ReportButton key={name} f={f} name={name} />)}
        </div>
      </Card>
      {dateGroup.visible && (
        <Card title={dateGroup.text} className="max-w-xl">
          <fieldset data-ctl={`${f.id}:grpDateReports`} disabled={!dateGroup.enabled}
            className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 pt-2 pb-3">
            <legend className="sr-only">{dateGroup.text}</legend>
            <ReportDate f={f} name="dtReportsFrom" labelName="label28" />
            <ReportDate f={f} name="dtReportsTo" labelName="label29" />
            <div className="col-start-2">
              <ReportButton f={f} name="btnPrintShiftTotalsReport" wide={false} />
            </div>
          </fieldset>
        </Card>
      )}
    </div>
  );
}
