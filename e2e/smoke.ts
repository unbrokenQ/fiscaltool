/**
 * Смоук-тест против живого ядра. Нужен запущенный `bun run dev` (http://localhost:1420).
 *   bun run e2e                      # ядро http://localhost:4445
 *   CORE=http://10.0.0.5:4445 bun run e2e
 *
 * Только безопасные действия: подключение, обход вкладок, кнопки чтения («Получить…», «Обновить») и
 * открытие диалогов с отменой (Esc). Ничего не сохраняет, не печатает, не закрывает смену/ФН.
 */
import { chromium, type Page } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { layoutIssues } from "./layout";
import networkProfiles from "../src-tauri/resources/networkProfiles.KG.json";

const APP = process.env.APP ?? "http://localhost:1420/";
const CORE = process.env.CORE ?? "http://localhost:4445";
const OUT = new URL("./.out/", import.meta.url).pathname;
const SAFE = /^(Получить|Обновить|Шаблоны|F$|Редактировать|Добавить|Изменить|Настройка интеграций)/;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const page = await browser.newPage({ viewport: { width: 964, height: 607 } });
const problems: string[] = [];
const fail = (s: string) => { problems.push(s); console.log(`   ✗ ${s}`); };
page.on("pageerror", (e) => fail(`pageerror: ${e.message}`));
let expectNetError = false;
page.on("console", (m) => { if (m.type() === "error" && !(expectNetError && /ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text()))) fail(`console.error: ${m.text()}`); });
page.on("response", (r) => { if (r.status() >= 400) fail(`HTTP ${r.status()} ${r.url()}`); });
await page.addInitScript(() => localStorage.setItem("devlog", "debug"));

const url = () => page.locator('[aria-label="cmbUrl"]').first();
const tabList = () => page.getByRole("tablist", { name: "Разделы конфигуратора" });
const tabsVisible = () => tabList().isVisible().catch(() => false);
const pause = (ms = 700) => page.waitForTimeout(ms);
const check = (ok: boolean, what: string) => ok ? console.log(`   ✓ ${what}`) : fail(what);

/** Закрывает MessageBox'ы (последняя кнопка = «ОК»/«Нет»), их тексты попадают в отчёт как наблюдения. */
const notes: string[] = [];
async function drain(p: Page, where: string) {
  for (let i = 0; i < 10; i++) {
    const box = p.getByRole("alertdialog").last();
    if (!(await box.isVisible().catch(() => false))) return;
    const text = (await box.innerText()).replace(/\s+/g, " ").trim();
    notes.push(`[${where}] ${text}`);
    console.log(`   ! MessageBox: ${text}`);
    await box.getByRole("button").last().click();
    await pause(400);
  }
}
async function closeDialogs(p: Page, where: string) {
  for (let i = 0; i < 5; i++) {
    await drain(p, where);
    const d = p.getByRole("dialog").last();
    if (!(await d.isVisible().catch(() => false))) return;
    const title = (await d.locator("h2").first().innerText().catch(() => "?")).trim();
    console.log(`   ◻ «${title}»`);
    for (const l of await layoutIssues(p, `${where} › ${title}`)) fail(l);
    await p.keyboard.press("Escape");
    await pause(500);
  }
}

console.log("▶ Подключение");
await page.goto(APP); await pause(500);
// Ввод в середину поля не сбивает курсор: «localhost» между «http://» и «:4445».
await url().fill("http://:4445"); await url().focus();
await url().evaluate((e: HTMLInputElement) => e.setSelectionRange(7, 7));
await page.keyboard.type("localhost", { delay: 20 });
check(await url().inputValue() === "http://localhost:4445", "ввод в середину адреса не сбивает курсор");
expectNetError = true;
await page.route("http://127.0.0.1:4999/**", (route) => route.abort("connectionrefused"));
await url().fill("http://127.0.0.1:4999"); await page.getByRole("button", { name: "Соединение" }).click();
const connectionError = page.getByRole("alertdialog");
check(await connectionError.waitFor({ timeout: 5000 }).then(() => true, () => false), "недоступное ядро → окно ошибки");
if (await connectionError.isVisible()) {
  await connectionError.getByRole("button").last().click();
  await connectionError.waitFor({ state: "hidden" });
}
await page.unroute("http://127.0.0.1:4999/**");
check(!(await tabsVisible()), "недоступное ядро → остаёмся на окне подключения");
expectNetError = false;
let releaseNetworkConfig!: () => void;
const networkConfigGate = new Promise<void>((resolve) => { releaseNetworkConfig = resolve; });
await page.route("**/fiscal/commons/getNetworkConfig/", async (route) => {
  await networkConfigGate;
  await route.continue();
}, { times: 1 });
await url().fill(CORE); await url().press("Enter"); await pause(1500);
await drain(page, "connect");
check(await tabsVisible(), `Enter (AcceptButton) подключает к ${CORE}`);
if (!(await tabsVisible())) { await browser.close(); process.exit(1); }

const registrationsTab = tabList().getByRole("tab", { name: "Регистрации", exact: true });
const registrationRequest = page.waitForRequest(
  "**/fiscal/commons/getAllRegistrations/",
  { timeout: 10000 },
).then(() => true, () => false);
try {
  await registrationsTab.click({ timeout: 5000 });
} finally {
  releaseNetworkConfig();
}
check(await registrationRequest, "регистрации загружаются после задержанных сетевых настроек");
await tabList().getByRole("tab", { name: "Сервис", exact: true }).click();

check(await page.evaluate(async () => {
  const style = getComputedStyle(document.body);
  const family = style.fontFamily.split(",")[0].trim();
  const fonts = await document.fonts.load(`13px ${family}`, "Сервер ОФД");
  return fonts.length > 0 && fonts.every((font) => font.status === "loaded") &&
    family.includes("Inter") && style.fontSize === "13px";
}), "Inter загружается для кириллицы, базовый текст 13 px");

const coreMode = (await page.getByText(/ядро на /).first().innerText()).split(" ядро на ")[0].trim().toUpperCase();
const profiles = networkProfiles[coreMode as keyof typeof networkProfiles];
if (profiles) {
  const ofd = page.getByRole("combobox", { name: "cmbOFDServer" });
  await ofd.click();
  const options = page.getByRole("listbox").getByRole("option");
  await options.first().waitFor();
  check(JSON.stringify(await options.allInnerTexts()) === JSON.stringify(Object.keys(profiles)), "список ОФД соответствует режиму ядра");
  await page.keyboard.press("Escape");
}

const tabs = tabList().getByRole("tab");
const names = (await tabs.allInnerTexts()).map((t) => t.trim());
console.log(`▶ Вкладки: ${names.join(" | ")}`);
if (names.length > 1) {
  await tabs.first().focus();
  await tabs.first().press("ArrowDown");
  check(await tabs.nth(1).evaluate((tab) => tab === document.activeElement), "стрелка вниз переводит фокус");
  await page.keyboard.press("Enter");
  check(await tabs.nth(1).getAttribute("aria-selected") === "true", "Enter активирует вкладку");
}
for (let i = 0; i < names.length; i++) {
  console.log(`▶ ${names[i]}`);
  await tabs.nth(i).click(); await pause(1200);
  await drain(page, names[i]);
  check(await tabs.nth(i).getAttribute("aria-selected") === "true", `выбрана вкладка «${names[i]}»`);
  for (const l of await layoutIssues(page, names[i])) fail(l);
  await page.screenshot({ path: `${OUT}${String(i + 1).padStart(2, "0")}-${names[i].replace(/[^\p{L}\d]+/gu, "_")}.png` });
  const panel = page.getByRole("tabpanel");
  for (const t of [...new Set((await panel.getByRole("button").allInnerTexts()).map((s) => s.trim()))].filter((s) => SAFE.test(s))) {
    const b = panel.getByRole("button", { name: t, exact: true }).first();
    if (!(await b.isEnabled().catch(() => false))) continue;
    console.log(`   · «${t}»`);
    await b.click(); await pause(1200);
    await closeDialogs(page, `${names[i]} › ${t}`);
  }
}

console.log("▶ «Сменить»");
await page.getByRole("button", { name: "Сменить" }).click(); await pause(800);
check(!(await tabsVisible()) && await page.getByRole("button", { name: "Соединение" }).isVisible(), "возврат к окну подключения");
check((await url().inputValue()) === CORE, "адрес последнего подключения сохранён");

const dev = await page.evaluate(() => (window as any).__devlog?.errors?.() ?? []);
writeFileSync(`${OUT}report.json`, JSON.stringify({ core: CORE, tabs: names, problems, notes, devlog: dev }, null, 1));
await browser.close();
console.log(`\nИтог: ${problems.length} проблем, ${notes.length} сообщений от ядра. Скриншоты и report.json: ${OUT}`);
for (const n of notes) console.log(`  ! ${n}`);
process.exit(problems.length ? 1 : 0);
