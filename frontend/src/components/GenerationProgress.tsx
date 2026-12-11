import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { GenerationJobResponse } from "../types/api";
import { StatusIndicator } from "./StatusIndicator";

interface GenerationProgressProps {
  job: GenerationJobResponse | null;
  uploading?: boolean;
  modelName?: string;
  onRetry?: () => void;
  onBack?: () => void;
}

type StepState = "done" | "active" | "pending" | "failed";

function derivePipelineSteps(
  job: GenerationJobResponse | null,
  uploading: boolean
): Array<{ label: string; state: StepState }> {
  if (uploading || !job) {
    return [
      { label: "Uploading image", state: "active" },
      { label: "Initializing reconstruction pipeline", state: "pending" },
      { label: "Running Ditto3D reconstruction", state: "pending" },
      { label: "Validating & finalizing 3D mesh", state: "pending" },
    ];
  }

  const s = job.stage.toLowerCase();
  if (job.status === "succeeded") {
    return [
      { label: "Uploading image", state: "done" },
      { label: "Initializing reconstruction pipeline", state: "done" },
      { label: "Running Ditto3D reconstruction", state: "done" },
      { label: "Validating & finalizing 3D mesh", state: "done" },
    ];
  }

  if (job.status === "failed") {
    return [
      { label: "Uploading image", state: "done" },
      { label: "Initializing reconstruction pipeline", state: "done" },
      { label: "Running Ditto3D reconstruction", state: "failed" },
      { label: "Validating & finalizing 3D mesh", state: "pending" },
    ];
  }

  const isFinalizing =
    s.includes("locating") || s.includes("validating generated") || s.includes("completed");
  const isReconstructing =
    s.includes("triposr") || s.includes("waiting for gpu") || isFinalizing;

  return [
    { label: "Uploading image", state: "done" },
    {
      label: "Initializing reconstruction pipeline",
      state: isReconstructing ? "done" : "active",
    },
    {
      label: "Running Ditto3D reconstruction",
      state: isFinalizing ? "done" : isReconstructing ? "active" : "pending",
    },
    {
      label: "Validating & finalizing 3D mesh",
      state: isFinalizing ? "active" : "pending",
    },
  ];
}

export function GenerationProgress({
  job,
  uploading = false,
  modelName,
  onRetry,
  onBack,
}: GenerationProgressProps) {
  const isFailed = job?.status === "failed";
  const isDone = job?.status === "succeeded";
  const isRunning = uploading || job?.status === "queued" || job?.status === "running";
  const steps = derivePipelineSteps(job, uploading);
  const currentStageText = uploading
    ? "Uploading image to Ditto3D server..."
    : job?.stage || "Queued for reconstruction";

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
            {isDone
              ? "3D Model Ready"
              : isFailed
              ? "Generation Failed"
              : "Generating 3D Model..."}
          </h1>
          <p className="mt-1 text-sm text-[#A8A298]">
            {isDone
              ? "Your 3D mesh has been reconstructed and validated."
              : isFailed
              ? "An error occurred during Ditto3D reconstruction."
              : "Please wait while we process your image."}
          </p>
        </div>

        {job && <StatusIndicator status={job.status} />}
      </div>

      <div className="rounded-3xl border border-white/[0.08] bg-[#1C1A18] p-8 sm:p-12">
        <div className="grid gap-10 md:grid-cols-12 items-center">
          {/* Circular Studio Progress Ring (no fake percentage) */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="#2A2723"
                  strokeWidth="8"
                />
                {isDone && (
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#7EA878"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                )}
                {isFailed && (
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#A85A52"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                )}
                {isRunning && (
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#D9B68C"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray="110 220"
                    className="origin-center animate-spin"
                    style={{ animationDuration: "1.8s" }}
                  />
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                {isRunning && (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin text-[#D9B68C] mb-1.5" />
                    <span className="text-xs font-medium uppercase tracking-wider text-[#E2C29B]">
                      {uploading
                        ? "Uploading"
                        : job?.status === "queued"
                        ? "Queued"
                        : "Processing"}
                    </span>
                  </>
                )}
                {isDone && (
                  <>
                    <CheckCircle2 className="h-7 w-7 text-[#7EA878] mb-1" />
                    <span className="text-xs font-medium text-[#B2D3AC]">
                      Completed
                    </span>
                  </>
                )}
                {isFailed && (
                  <>
                    <AlertTriangle className="h-7 w-7 text-[#E6A49E] mb-1" />
                    <span className="text-xs font-medium text-[#E6A49E]">
                      Error
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="mt-4 text-xs text-[#A8A298] text-center">
              {job?.model_name || modelName || "Ditto3D Model"}
            </p>
          </div>

          {/* Real Backend Stage Checklist */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-3.5">
              {steps.map((step) => (
                <div key={step.label} className="flex items-center gap-3.5">
                  {step.state === "done" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D9B68C] text-[#181614]">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                  )}
                  {step.state === "active" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#D9B68C] bg-[#D9B68C]/15">
                      <span className="h-2 w-2 rounded-full bg-[#D9B68C] animate-pulse" />
                    </span>
                  )}
                  {step.state === "pending" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/[0.18] bg-transparent" />
                  )}
                  {step.state === "failed" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#A85A52]/60 bg-[#8E443D]/25 text-[#E6A49E]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                  )}

                  <span
                    className={`text-sm ${
                      step.state === "active"
                        ? "font-semibold text-[#F4F0EA]"
                        : step.state === "done"
                        ? "text-[#D8D1C7]"
                        : step.state === "failed"
                        ? "font-medium text-[#E6A49E]"
                        : "text-[#78726A]"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#141311] px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-[#78726A]">
                Backend Status
              </p>
              <p className="mt-0.5 text-sm text-[#D8D1C7]">{currentStageText}</p>
            </div>
          </div>
        </div>

        {isFailed && (
          <div className="mt-8 rounded-2xl border border-[#A85A52]/40 bg-[#8E443D]/15 p-5 space-y-3">
            <p className="text-sm font-medium text-[#E6A49E]">
              Reconstruction Error Details
            </p>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs text-[#E6A49E]/90 font-mono">
              {job?.error || "An unknown error occurred during Ditto3D reconstruction."}
            </pre>
            <div className="flex flex-wrap gap-3 pt-1">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-4 py-2 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry Generation
                </button>
              )}
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#24211E] px-4 py-2 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Upload
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
