import { createRoot } from "react-dom/client";
import { FormModel, FormBody, type FormSpec } from "@/ui/form";
import { DialogHost, openDialog } from "@/ui/host";
import { Win } from "@/ui/window";
import "@/index.css";

const layouts = import.meta.glob<FormSpec>("../src/gen/*.json", { eager: true, import: "default" });

export function openLayout(name: string) {
  const spec = layouts[`../src/gen/${name}.json`];
  const form = new FormModel(spec);
  void openDialog((close) => (
    <Win title={name} width={spec.width} height={spec.height} onClose={() => close(null)}>
      <FormBody f={form} />
    </Win>
  ));
}

createRoot(document.getElementById("root")!).render(<DialogHost />);
