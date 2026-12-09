import { AlertTriangle, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import type { GenerationJobResponse } from "../types/api";
import { StatusIndicator } from "./StatusIndicator";

interface GenerationProgressProps {
  job: GenerationJobResponse;
  onRetry?: () => void;
}

export function GenerationProgress({ job, onRetry }: GenerationProgressProps) {
  const isRunning = job.status === "queued" || job.status === "running";
  const isFailed = job.status === "failed";
  const isDone = job.status === "succeeded";

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Job ID: {job.job_id}
          </p>
          <h3 className="text-lg font-semibold text-white">{job.model_name}</h3>
        </div>
        <StatusIndicator status={job.status} />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <div className="flex items-center gap-3">
          {isRunning && <Loader2 className="h-5 w-5 animate-spin text-indigo-400 shrink-0" />}
          {isDone && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
          {isFailed && <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />}
          <div>
            <p className="text-sm font-medium text-slate-200">Current Stage</p>
            <p className="text-sm text-slate-400">{job.stage}</p>
          </div>
        </div>

        {isRunning && (
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-indigo-500" />
          </div>
        )}
      </div>

      {isFailed && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3">
          <p className="text-sm font-medium text-rose-200">Reconstruction Error</p>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs text-rose-300/90 font-mono">
            {job.error || "An unknown error occurred during TripoSR reconstruction."}
          </pre>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-500 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Generation
            </button>
          )}
        </div>
      )}
    </div>
  );
}
