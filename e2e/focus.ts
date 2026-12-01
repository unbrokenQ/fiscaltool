import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import tabOrder from "../src/gen/tabOrder.json";

type Control = { name: string; children?: Control[] };

const app = process.env.APP ?? "http://localhost:1420/";
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const fixture = "/e2e/focus-fixture.tsx";
const failures: string[] = [];
let loginPairs = 0;

try {
  await page.goto(new URL("/e2e/focus.html", app).href);
  for (const [name, order] of Object.entries(tabOrder)) {
    try {
      const spec: { controls: Control[] } = JSON.parse(await readFile(new URL(`../src/gen/${name}.json`, import.meta.url), "utf8"));
      const indexes: Record<string, number> = order;
      const flatten = (controls: Control[]): string[] => [...controls].sort((left, right) =>
        (indexes[left.name] ?? Infinity) - (indexes[right.name] ?? Infinity)
      ).flatMap((control) => [control.name, ...flatten(control.children ?? [])]);
      const expected = flatten(spec.controls);
      await page.evaluate(async ({ fixture, name }) => (await import(fixture)).openLayout(name), { fixture, name });
      const dialog = page.getByRole("dialog", { name, exact: true });
      const close = dialog.getByRole("button", { name: "Закрыть", exact: true });
      await close.focus();
      const visited: string[] = [];
      let wrapped = false;
      for (let step = 0; step < expected.length * 4 + 12; step++) {
        await page.keyboard.press("Tab");
        const active = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element?.closest("[role=dialog]")) return null;
          const control = element.closest("[data-ctl]")?.getAttribute("data-ctl");
          return control?.split(":").pop() || element.closest("[aria-label]")?.getAttribute("aria-label") || "";
        });
        assert.notEqual(active, null, "фокус вышел из диалога");
        if (active === "Закрыть") { wrapped = true; break; }
        if (active && expected.includes(active) && !visited.includes(active)) visited.push(active);
      }
      assert.ok(wrapped, "Tab не вернулся на кнопку закрытия");
      assert.deepEqual(visited, expected.filter((control) => visited.includes(control)), "порядок Tab отличается от WinForms");

      const login = ["txtUsername", "txtLogin"].find((control) => visited.includes(control));
      if (login && visited.includes("txtPassword")) {
        const loginField = dialog.getByRole("textbox", { name: login, exact: true });
        const password = dialog.locator('input[aria-label="txtPassword"]');
        await loginField.focus();
        await page.keyboard.press("Tab");
        assert.ok(await password.evaluate((field) => field === document.activeElement), "после логина Tab должен открыть поле пароля");
        await page.keyboard.press("Shift+Tab");
        assert.ok(await loginField.evaluate((field) => field === document.activeElement), "Shift+Tab должен вернуть фокус на логин");
        loginPairs++;
      }
    } catch (error) {
      failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name, exact: true }).waitFor({ state: "hidden", timeout: 3000 });
    }
  }
} finally {
  await browser.close();
}

for (const failure of failures) console.error(failure);
console.log(`Формы: ${Object.keys(tabOrder).length - failures.length}/${Object.keys(tabOrder).length}. Логин → пароль → логин: ${loginPairs}.`);
process.exitCode = failures.length ? 1 : 0;
