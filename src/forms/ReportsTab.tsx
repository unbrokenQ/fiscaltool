import { Button } from "@ui-sdk/react/button";
import { DateInput } from "@ui-sdk/react/date-input";
import type { FormModel } from "@/ui/form";

const reportActions = [
  "btnPrintXReport",
  "btnPrintLastDocument",
  "btnPrintLastZReport",
  "btnPrintTotalsReport",
];

function ReportButton({ f, name }: { f: FormModel; name: string }) {
  const control = f.c[name];
  if (!control.visible) return null;

  return (
    <Button
      type="button"
      data-ctl={`${f.id}:${name}`}
      className="h-auto min-h-8 w-full justify-start px-3 py-1 text-left text-ui-body whitespace-normal"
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
      <span id={labelId} className="text-ui-body" style={label.style}>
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
          className="h-8 w-full min-w-0 px-2 text-ui-body"
        />
      ) : <span />}
    </>
  );
}

export function ReportsTab({ f }: { f: FormModel }) {
  const dateGroup = f.c.grpDateReports;

  return (
    <div className="flex w-full max-w-96 flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        {reportActions.map((name) => <ReportButton key={name} f={f} name={name} />)}
      </div>
      {dateGroup.visible && (
        <fieldset
          data-ctl={`${f.id}:grpDateReports`}
          disabled={!dateGroup.enabled}
          className="min-w-0 rounded-md border border-(--ui-border) px-3 pb-3"
        >
          <legend className="px-1 text-ui-body font-semibold">{dateGroup.text}</legend>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 pt-2">
            <ReportDate f={f} name="dtReportsFrom" labelName="label28" />
            <ReportDate f={f} name="dtReportsTo" labelName="label29" />
            <div className="col-span-full pt-1">
              <ReportButton f={f} name="btnPrintShiftTotalsReport" />
            </div>
          </div>
        </fieldset>
      )}
    </div>
  );
}
