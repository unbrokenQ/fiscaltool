import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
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

function CopyResponse({ text }: { text: string }) {
  const [feedback, setFeedback] = useState<{ status: "copied" | "failed" }>();
  const copyState = feedback?.status ?? "idle";
  const request = useRef(0);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    const current = ++request.current;
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { ok = false; }
    if (current === request.current) setFeedback({ status: ok ? "copied" : "failed" });
  }

  return (
    <>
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
    </>
  );
}

const JsonContent = memo(function JsonContent({ text }: { text: string }) {
  if (!text) return <p className="p-3 text-(--ui-muted-foreground)">Здесь появится JSON после запроса к сервису.</p>;
  let offset = 0;
  const lines = text.split("\n").map((line) => {
    const start = offset;
    offset += line.length + 1;
    return { text: line, start };
  });
  return (
    <pre
      tabIndex={0}
      aria-label="Содержимое JSON"
      className="min-h-0 min-w-0 flex-1 select-text overflow-x-hidden overflow-y-auto overscroll-x-none text-ui-body leading-5 [font-family:var(--ui-font-mono)]"
    >
      <code className="block min-w-0">
        {lines.map((line, index) => (
          <span key={line.start} className="grid min-h-5 grid-cols-[2.5rem_minmax(0,1fr)]">
            <span
              aria-hidden="true"
              className="select-none pr-3 text-right text-(--ui-muted-foreground)"
            >
              {index + 1}
            </span>
            <span className="whitespace-pre-wrap pr-3 [overflow-wrap:anywhere]">{highlight(line.text)}</span>
          </span>
        ))}
      </code>
    </pre>
  );
});

export function JsonView({
  text,
  style,
  controlId,
}: {
  text: string;
  style: CSSProperties;
  controlId: string;
}) {
  return (
    <section
      data-ctl={controlId}
      style={style}
      aria-label="Ответ сервиса"
      className="flex flex-col overflow-hidden rounded-lg border border-(--ui-border) bg-(--ui-background)"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-(--ui-border) bg-(--app-raised) px-3 py-2">
        <span className="font-semibold">Ответ сервиса</span>
        <span className="rounded border border-(--ui-border) px-1 font-mono text-[10px] text-(--ui-muted-foreground)">
          JSON
        </span>
        <CopyResponse key={text} text={text} />
      </header>
      <JsonContent text={text} />
    </section>
  );
}
