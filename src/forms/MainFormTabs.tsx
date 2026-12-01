import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { display, type Spec } from "@/ui/form";
import { at } from "@/ui/box";
import type { MainForm } from "./MainForm";
import { ReportsTab } from "./ReportsTab";
import { ServiceTab } from "./ServiceTab";
import { PaymentSystemsTab } from "./PaymentSystemsTab";
import { FlowPage } from "./FlowPage";

export function MainFormTabs({ form, layout, panelLeft, panelTop }: {
  form: MainForm;
  layout: Spec;
  panelLeft: number;
  panelTop: number;
}) {
  const f = form.f;
  const navigation = f.c.lstTabs;
  return (
    <Tabs orientation="vertical" activation="manual" value={form.selectedTab}
      onValueChange={(value) => {
        const index = form.pages.findIndex((page) => page.name === value);
        if (index >= 0 && index < navigation.items.length) navigation.selectedIndex = index;
      }}>
      <TabsList aria-label="Разделы конфигуратора" style={at(layout)}
        className="flex-col gap-0.5 overflow-y-auto border-(--ui-border) pr-2">
        {form.pages.map((page, index) => (
          <TabsTab key={page.name} value={page.name} disabled={index >= navigation.items.length}
            className="section-tab relative m-0 h-auto min-h-control shrink-0 justify-start rounded-md border-0 px-3 py-1.5 text-start text-ui-body text-(--ui-foreground) hover:bg-(--app-hover) data-[selected]:bg-(--app-selected) data-[selected]:font-medium data-[selected]:before:absolute data-[selected]:before:inset-y-1.5 data-[selected]:before:left-0 data-[selected]:before:w-[3px] data-[selected]:before:rounded-full data-[selected]:before:bg-(--app-accent-fg)">
            {display(page.text)}
          </TabsTab>
        ))}
      </TabsList>
      {form.pages.map((page) => (
        <TabsPanel key={page.name} value={page.name} className="p-0"
          style={at({ x: panelLeft, y: panelTop, w: page.w, h: page.h })}>
          {page.name === form.selectedTab && (
            page.name === "tabReports"
              ? <ReportsTab f={f} />
              : page.name === "tabService"
                ? <ServiceTab form={f} />
                : page.name === "tabPaymentSystems"
                  ? <PaymentSystemsTab form={f} />
                  : <FlowPage form={f} page={page} />
          )}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
