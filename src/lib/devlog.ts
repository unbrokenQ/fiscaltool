/**
 * Dev-логирование: только при `import.meta.env.DEV` (в production-сборке тела функций вырезаются).
 *
 * - запросы к ядру: команда, тело (секреты скрыты, base64 свёрнут), статус, время, форма ответа;
 * - события форм WinForms с обработчиком, открытие/закрытие окон, MessageBox ошибок;
 * - необработанные исключения и промисы;
 * - предупреждения: медленный запрос, запрос отброшен из-за isExecuting, ответ status ≠ 0.
 *
 * Пишет в консоль webview (группы с цветом) и пачками шлёт в терминал Vite (`/__devlog` → `.devlog/*.jsonl`).
 * Уровень: `localStorage.devlog = "debug" | "info" | "warn"` (по умолчанию info), в консоли — `__devlog.level("debug")`.
 */

type Level = "debug" | "info" | "warn" | "error";
type Kind = "req" | "event" | "dialog" | "msg" | "error" | "app";
export interface LogEntry { t: number; level: Level; kind: Kind; msg: string; data?: unknown; ms?: number }

const DEV = import.meta.env.DEV;
const ORDER: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const SLOW_MS = 1500;
const SECRET = /^(_authToken|authToken|token|password|pass|pin|pinCode|code|activationCode|secret|apiKey|key|login)$/i;
const B64 = /^[A-Za-z0-9+/]{120,}={0,2}$/;

let minLevel: Level = "info";
try { const v = localStorage.getItem("devlog"); if (v && v in ORDER) minLevel = v as Level; } catch { /* нет storage */ }

const history: LogEntry[] = [];
let queue: LogEntry[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** Копия для лога: секреты → "***", длинный base64 → "<base64 N KB>", длинные строки и массивы обрезаются. */
export function sanitize(v: unknown, depth = 0): unknown {
  if (v == null || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") {
    if (B64.test(v)) return `<base64 ${(v.length * 0.75 / 1024).toFixed(1)} KB>`;
    return v.length > 400 ? `${v.slice(0, 400)}… (+${v.length - 400})` : v;
  }
  if (typeof v === "bigint") return `${v}n`;
  if (v instanceof Uint8Array) return `<bytes ${v.length}>`;
  if (depth > 6) return "…";
  if (Array.isArray(v)) {
    const head = v.slice(0, 30).map((x) => sanitize(x, depth + 1));
    return v.length > 30 ? [...head, `… +${v.length - 30}`] : head;
  }
  if (typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = SECRET.test(k) && x != null && x !== "" ? "***" : sanitize(x, depth + 1);
    return o;
  }
  return String(v);
}

/** Краткая форма ответа: ключи верхнего уровня и длины массивов. */
function shape(v: unknown): string {
  if (!v || typeof v !== "object") return typeof v;
  return Object.entries(v as Record<string, unknown>)
    .filter(([k]) => k !== "status")
    .map(([k, x]) => Array.isArray(x) ? `${k}[${x.length}]` : x && typeof x === "object" ? `${k}{}` : k)
    .join(", ") || "∅";
}

function flush() {
  timer = null;
  if (!queue.length) return;
  const batch = queue; queue = [];
  fetch("/__devlog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(batch), keepalive: true })
    .catch(() => { /* фронт открыт не через dev-сервер — только консоль */ });
}

const STYLE: Record<Level, string> = {
  debug: "color:#888", info: "color:#2563eb", warn: "color:#b45309;font-weight:bold", error: "color:#dc2626;font-weight:bold",
};

function emit(e: LogEntry) {
  if (!DEV) return;
  history.push(e);
  if (history.length > 2000) history.splice(0, history.length - 2000);
  if (ORDER[e.level] < ORDER[minLevel]) return;
  const label = `%c[${e.kind}] ${e.msg}${e.ms != null ? ` · ${e.ms} ms` : ""}`;
  if (e.data !== undefined) {
    console.groupCollapsed(label, STYLE[e.level]);
    console.log(e.data);
    console.groupEnd();
  } else console.log(label, STYLE[e.level]);
  queue.push(e);
  if (e.level === "error") flush();
  else timer ??= setTimeout(flush, 300);
}

const log = (level: Level, kind: Kind, msg: string, data?: unknown, ms?: number) =>
  emit({ t: Date.now(), level, kind, msg, data: data === undefined ? undefined : sanitize(data), ms });

let reqSeq = 0;

export const devlog = {
  /** Начало запроса; возвращает функцию завершения. */
  request(command: string, body: unknown) {
    if (!DEV) return { ok() {}, fail() {} };
    const id = ++reqSeq;
    const t0 = performance.now();
    log("debug", "req", `#${id} → ${command}`, body);
    const ms = () => Math.round(performance.now() - t0);
    return {
      ok(res: Record<string, unknown>) {
        const d = ms();
        const st = Number(res?.status);
        if (st !== 0) log("warn", "req", `#${id} ${command} status=${st}: ${String(res?.errorMessage ?? "")}`, { request: body, response: res }, d);
        else log(d > SLOW_MS ? "warn" : "info", "req", `#${id} ${command} ✓ ${shape(res)}${d > SLOW_MS ? " (медленно)" : ""}`, { request: body, response: res }, d);
      },
      fail(err: unknown) {
        log("error", "req", `#${id} ${command} ✗ ${err instanceof Error ? err.message : String(err)}`, { request: body }, ms());
      },
    };
  },
  /** Запрос отброшен: предыдущий ещё выполняется (поведение RequestHelper оригинала). */
  dropped(command: string) { log("warn", "req", `${command} отброшен: выполняется другой запрос (isExecuting)`); },
  event(form: string, ctl: string, event: string, method: string | undefined) {
    log(event === "Click" || event === "Load" ? "info" : "debug", "event", `${form}.${ctl}.${event}${method ? ` → ${method}` : ""}`);
  },
  handlerError(form: string, ctl: string, event: string, err: unknown) {
    log("error", "error", `обработчик ${form}.${ctl}.${event}: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err.stack : err);
  },
  dialog(action: "open" | "close", title: string, result?: unknown) {
    log("info", "dialog", `${action === "open" ? "▶" : "■"} ${title}${action === "close" ? ` (${result == null ? "Cancel" : "OK"})` : ""}`);
  },
  message(caption: string, text: string, icon: string) {
    log(icon === "error" ? "error" : icon === "warning" ? "warn" : "info", "msg", `MessageBox «${caption}»: ${text}`);
  },
  app(msg: string, data?: unknown) { log("info", "app", msg, data); },
  /** Почему объект считается изменённым: список путей, которые отличаются. */
  diff(label: string, before: unknown, after: unknown) {
    if (!DEV) return;
    const paths: string[] = [];
    const walk = (a: unknown, b: unknown, path: string) => {
      if (paths.length > 20) return;
      if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
        const ka = Object.keys(a), kb = Object.keys(b);
        for (const k of new Set([...ka, ...kb])) walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k);
        if (ka.filter((k) => k in (b as object)).join() !== kb.filter((k) => k in (a as object)).join()) paths.push(`${path || "<root>"}: порядок ключей`);
      } else if (JSON.stringify(a) !== JSON.stringify(b)) {
        paths.push(`${path}: ${a === undefined ? "∅" : JSON.stringify(sanitize(a))} → ${b === undefined ? "∅" : JSON.stringify(sanitize(b))}`);
      }
    };
    walk(before, after, "");
    log("debug", "app", `${label} изменён: ${paths.join("; ") || "отличается только сериализация"}`);
  },
};

if (DEV && typeof window !== "undefined") {
  window.addEventListener("error", (e) => log("error", "error", `uncaught: ${e.message}`, e.error?.stack ?? `${e.filename}:${e.lineno}`));
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    log("error", "error", `unhandled rejection: ${r instanceof Error ? r.message : String(r)}`, r instanceof Error ? r.stack : r);
  });
  window.addEventListener("pagehide", flush);
  Object.assign(window, {
    __devlog: {
      history,
      level(l: Level) { minLevel = l; try { localStorage.setItem("devlog", l); } catch { /* */ } },
      errors: () => history.filter((e) => e.level === "error" || e.level === "warn"),
    },
  });
}
