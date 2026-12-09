import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import type { JobStatus } from "../types/api";

interface StatusIndicatorProps {
  status: JobStatus;
  stage?: string;
}

export function StatusIndicator({ status, stage }: StatusIndicatorProps) {
  const config: Record<
    JobStatus,
    { label: string; classes: string; icon: typeof Clock; spin?: boolean }
  > = {
    queued: {
      label: "Queued",
      classes: "border-slate-700 bg-slate-800/80 text-slate-300",
      icon: Clock,
    },
    running: {
      label: "Processing",
      classes: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
      icon: Loader2,
      spin: true,
    },
    succeeded: {
      label: "Completed",
      classes: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
      icon: CheckCircle2,
    },
    failed: {
      label: "Failed",
      classes: "border-rose-500/40 bg-rose-500/15 text-rose-300",
      icon: XCircle,
    },
  };

  const { label, classes, icon: Icon, spin } = config[status];

  return (
    <div className="inline-flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${classes}`}
      >
        <Icon className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />
        {label}
      </span>
      {stage && <span className="text-xs text-slate-400">{stage}</span>}
    </div>
  );
}
