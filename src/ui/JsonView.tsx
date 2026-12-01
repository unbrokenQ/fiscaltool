import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, X } from "lucide-react";

/** Сколько кнопка показывает результат копирования, прежде чем вернуть «Копировать». */
const COPY_FEEDBACK_MS = 1500;

const tokenPattern =
  /("(?:\\.|[^"\\])*")([ \t]*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g;
const stringColor = "text-[light-dark(#0a3069,#a5d6ff)]";
const valueColor = "text-[light-dark(#0550ae,#79c0ff)]";

function highlight(line: string) {
  const parts = [];
  let cursor = 0;
  for (const match of line.matchAll(tokenPattern)) {
    const [token, quoted, colon] = match;
    const start = match.index;
    parts.push(line.slice(cursor, start));
    parts.push(
      <span key={start} className={quoted && !colon ? stringColor : valueColor}>
        {quoted ?? token}
      </span>,
    );
    if (colon) parts.push(colon);
    cursor = start + token.length;
  }
  parts.push(line.slice(cursor));
  return parts;
}

export function JsonView({
  text,
  style,
  controlId,
}: {
  text: string;
  style: CSSProperties;
  controlId: string;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Новый ответ сервиса — кнопка снова «Копировать».
  useEffect(() => { clearTimeout(timer.current); setCopyState("idle"); }, [text]);
  const lines = text ? text.split("\n") : [];

  async function copy() {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { ok = false; }
    setCopyState(ok ? "copied" : "failed");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopyState("idle"), COPY_FEEDBACK_MS);
  }

  return (
    <section
      data-ctl={controlId}
      style={style}
      aria-label="Ответ сервиса"
      className="flex flex-col overflow-hidden rounded-md border border-(--ui-border) bg-(--ui-background)"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-(--ui-border) bg-(--ui-muted) px-3 py-2">
        <span className="font-semibold">Ответ сервиса</span>
        <span className="rounded border border-(--ui-border) px-1 font-mono text-[10px] text-(--ui-muted-foreground)">
          JSON
        </span>
        <button
          type="button"
          disabled={!text}
          onClick={copy}
          className="ml-auto grid rounded-md border border-(--app-btn-border) bg-(--app-btn) px-2 py-1 hover:enabled:bg-(--app-btn-hover) disabled:opacity-50"
        >
          {/* Все подписи в одной ячейке grid: ширина кнопки = самой длинной, при смене текста она не прыгает. */}
          {(["idle", "copied", "failed"] as const).map((s) => (
            <span key={s} aria-hidden={s !== copyState}
              className={`col-start-1 row-start-1 flex items-center justify-center gap-1 transition-opacity duration-150 ${s === copyState ? "opacity-100" : "invisible opacity-0"} ${s === "copied" ? "text-[light-dark(#1a7f37,#3fb950)]" : s === "failed" ? "text-(--app-danger)" : ""}`}>
              {s === "copied" && <Check className="size-3.5" />}
              {s === "failed" && <X className="size-3.5" />}
              {s === "idle" ? "Копировать" : s === "copied" ? "Скопировано" : "Ошибка"}
            </span>
          ))}
        </button>
        <span role="status" className="sr-only">
          {copyState === "copied" ? "Скопировано" : copyState === "failed" ? "Не удалось скопировать" : ""}
        </span>
      </header>
      {lines.length ? (
        <pre
          tabIndex={0}
          aria-label="Содержимое JSON"
          className="min-h-0 flex-1 select-text overflow-auto text-ui-body leading-5 [font-family:var(--ui-font-mono)]"
        >
          <code className="block w-max min-w-full">
            {lines.map((line, index) => (
              <span key={index} className="block hover:bg-(--ui-muted)">
                <span
                  aria-hidden="true"
                  className="inline-block min-w-10 select-none pr-3 text-right text-(--ui-muted-foreground)"
                >
                  {index + 1}
                </span>
                <span className="pr-3">{highlight(line)}</span>
                {index < lines.length - 1 ? "\n" : null}
              </span>
            ))}
          </code>
        </pre>
      ) : (
        <p className="p-3 text-(--ui-muted-foreground)">
          Здесь появится JSON после запроса к сервису.
        </p>
      )}
    </section>
  );
}
