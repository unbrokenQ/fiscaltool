import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import type { Plugin } from "vite";

/** Принимает логи webview (`src/lib/devlog.ts`) и печатает их в терминал dev-сервера + `.devlog/<сессия>.jsonl`. */
export function devlogPlugin(): Plugin {
  const dir = fileURLToPath(new URL("../.devlog/", import.meta.url));
  const file = `${dir}${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`;
  const latest = `${dir}latest.jsonl`;
  const color = { debug: "\x1b[90m", info: "\x1b[36m", warn: "\x1b[33m", error: "\x1b[31m" } as Record<string, string>;
  return {
    name: "fca-devlog",
    apply: "serve",
    configureServer(server) {
      mkdirSync(dir, { recursive: true });
      appendFileSync(latest, "", { flag: "w" });
      server.middlewares.use("/__devlog", (req, res) => {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          try {
            const entries = JSON.parse(body) as { t: number; level: string; kind: string; msg: string; ms?: number }[];
            const lines = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
            appendFileSync(file, lines);
            appendFileSync(latest, lines);
            for (const e of entries) {
              const time = new Date(e.t).toTimeString().slice(0, 8);
              console.log(`${color[e.level] ?? ""}${time} [${e.kind}] ${e.msg}${e.ms != null ? ` · ${e.ms} ms` : ""}\x1b[0m`);
            }
          } catch { /* битая пачка */ }
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}
