import * as React from "react";
import { devlog } from "@/lib/devlog";

/** Ошибка рендера не оставляет белое окно: показываем её текст и даём перезапустить интерфейс. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    devlog.app(`ошибка рендера: ${error.message}`, { stack: error.stack, componentStack: info.componentStack });
    console.error(error, info.componentStack);
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" className="flex h-full flex-col gap-2 overflow-auto bg-[var(--app-panel)] p-3 text-ui-body">
        <div className="font-semibold text-[var(--app-danger)]">Ошибка интерфейса</div>
        <div className="whitespace-pre-wrap">{error.message}</div>
        {import.meta.env.DEV && <pre className="whitespace-pre-wrap text-ui-small text-[var(--ui-muted-foreground)]">{error.stack}</pre>}
        <button type="button" className="self-start rounded border border-[var(--app-border)] px-3 py-1 hover:bg-[var(--app-hover)]"
          onClick={() => location.reload()}>Перезапустить</button>
      </div>
    );
  }
}
