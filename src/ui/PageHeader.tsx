import type * as React from "react";
import { cn } from "@/lib/utils";

/** Заголовок раздела: название слева, действия раздела справа. Главное действие стоит последним. */
export function PageHeader({ title, description, children, className }: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex min-h-control flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}>
      <div className="min-w-0">
        <h2 className="text-ui-section font-semibold tracking-[-0.01em] text-balance">{title}</h2>
        {description && <p className="mt-0.5 text-ui-body text-(--ui-muted-foreground)">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}

/** Поверхность-карточка: рамка, радиус 12 px, внутренний отступ 16 px. */
export function Card({ title, description, tone, children, className, ...rest }: React.HTMLAttributes<HTMLElement> & {
  title?: React.ReactNode;
  description?: React.ReactNode;
  tone?: "danger";
}) {
  return (
    <section {...rest} className={cn("min-w-0 rounded-lg border bg-(--ui-background)",
      tone === "danger" ? "border-(--app-danger-border)" : "border-(--ui-border)", className)}>
      {title && <div className="px-4 pt-3">
        <h3 className="text-ui-body font-semibold">{title}</h3>
        {description && <p className="mt-0.5 text-ui-small text-(--ui-muted-foreground)">{description}</p>}
      </div>}
      {children}
    </section>
  );
}
