import type { Page } from "playwright-core";
/** Проверка вёрстки: содержимое выходит за рамку контрола из разметки, перекрытие интерактивных контролов. */
export async function layoutIssues(page: Page, where: string): Promise<string[]> {
  return page.evaluate((where) => {
    const out: string[] = [];
    const visible = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== "hidden"; };
    const els = [...document.querySelectorAll<HTMLElement>("[style*='position: absolute']")]
      .filter((e) => e.offsetParent !== null && visible(e) && !e.closest("[role=alertdialog],[role=dialog]") && e.style.width);
    const name = (e: HTMLElement) => e.getAttribute("aria-label") || e.querySelector("[aria-label]")?.getAttribute("aria-label")
      || (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30) || e.tagName;
    const boxes: { e: HTMLElement; r: DOMRect; n: string }[] = [];
    for (const e of els) {
      const r = e.getBoundingClientRect();
      // 1) содержимое (элементы и текст) за правой/нижней границей рамки
      let right = 0;
      for (const d of e.querySelectorAll("*")) {
        if (d.matches("textarea[aria-hidden],input[type=hidden],[hidden]") || !visible(d)) continue;
        if (d.closest("[style*='position: absolute']") !== e) continue; // вложенные контролы проверятся сами
        right = Math.max(right, d.getBoundingClientRect().right);
      }
      if (!e.matches("input,textarea") && e.childNodes.length) {
        const range = document.createRange(); range.selectNodeContents(e);
        for (const rr of range.getClientRects()) if (rr.width > 0) right = Math.max(right, rr.right);
      }
      const isContainer = e.querySelector("[style*='position: absolute']");
      const clipsHorizontally = getComputedStyle(e).overflowX !== "visible";
      if (clipsHorizontally) right = Math.min(right, r.right);
      if (!isContainer && right > r.right + 2) out.push(`[${where}] «${name(e)}» выходит за рамку на ${Math.round(right - r.right)}px`);
      const interactive = e.matches("button,input,textarea,[role=combobox],[role=listbox]")
        || !!e.querySelector(":scope > button, :scope > input, :scope > [role=combobox], :scope > [role=group]");
      if (interactive) boxes.push({ e, r: new DOMRect(r.left, r.top, Math.max(r.width, right - r.left), r.height), n: name(e) });
      else if (!isContainer && e.innerText?.trim()) boxes.push({ e, r: new DOMRect(r.left, r.top, Math.max(1, Math.min(r.width, right - r.left)), r.height), n: "label " + name(e) });
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      if (a.n.startsWith("label ") && b.n.startsWith("label ")) continue;
      const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ox > 2 && oy > 4) out.push(`[${where}] перекрытие «${a.n}» × «${b.n}» (${Math.round(ox)}×${Math.round(oy)})`);
    }
    return out;
  }, where);
}
