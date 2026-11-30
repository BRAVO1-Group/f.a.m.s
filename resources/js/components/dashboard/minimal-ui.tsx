import type { ReactNode } from "react";
import { Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Minimalist info icon that reveals helper text on hover. */
export function InfoTooltip({
  text,
  label = "More info",
}: {
  text: string;
  label?: string;
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <Info className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Minimalist dashboard page header with clear typographic hierarchy. */
export function DashboardHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border/50 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow && (
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/** Flat, border-only minimalist section container. */
export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <section
      className={cn("rounded-xl border border-border/60 bg-card shadow-none", className)}
    >
      <div className="flex flex-col gap-2 border-b border-border/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
          {description && <InfoTooltip text={description} label={`${title} info`} />}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("p-5", contentClassName)}>{children}</div>
    </section>
  );
}

/** Quiet inline key-value strip for secondary metrics without extra card clutter. */
export function StatStrip({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-4 rounded-xl border border-border/60 bg-card px-5 py-3.5 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="space-y-0.5">
          <p className="text-xs text-muted-foreground">{item.label}</p>
          <p className="font-display text-base font-semibold tabular-nums text-foreground">
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Minimalist dot + text status indicator. */
export function StatusPill({ status }: { status: string }) {
  const normalized = (status || "unknown").toLowerCase();

  let dotClass = "bg-muted-foreground/50";
  if (["active", "approved", "completed"].includes(normalized)) {
    dotClass = "bg-emerald-500";
  } else if (["pending", "submitted"].includes(normalized)) {
    dotClass = "bg-amber-500";
  } else if (["rejected", "declined", "needs_correction"].includes(normalized)) {
    dotClass = "bg-rose-500";
  }

  const label = normalized === "submitted" ? "Pending review" : normalized.replace(/_/g, " ");

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-foreground/85">
      <span className={cn("size-1.5 rounded-full shrink-0", dotClass)} />
      {label}
    </span>
  );
}
