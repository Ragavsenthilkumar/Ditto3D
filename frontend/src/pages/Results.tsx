import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { DownloadPanel } from "../components/DownloadPanel";
import { GenerationProgress } from "../components/GenerationProgress";
import { ModelViewer } from "../components/ModelViewer";
import { Sidebar } from "../components/Sidebar";
import { StatusIndicator } from "../components/StatusIndicator";
import { api } from "../services/api";
import type { GenerationJobResponse } from "../types/api";

export function Results() {
  const { jobId } = useParams<{ jobId: string }>();
  const [job, setJob] = useState<GenerationJobResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let active = true;

    const fetchResult = async () => {
      try {
        const data = await api.getJobResult(jobId);
        if (active) {
          setJob(data);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load result");
          setLoading(false);
        }
      }
    };

    void fetchResult();
    return () => {
      active = false;
    };
  }, [jobId]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex gap-8">
      <Sidebar />

      <main className="flex-1 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/history"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white">
                {job?.model_name || "3D Model Result"}
              </h1>
              <p className="text-xs text-slate-400 font-mono">Job ID: {jobId}</p>
            </div>
          </div>

          {job && <StatusIndicator status={job.status} />}
        </div>

        {loading && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-16 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-400" />
            <p className="mt-3 text-sm text-slate-400">Loading reconstruction result...</p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            {error}
          </div>
        )}

        {job && job.status === "succeeded" && job.download_url && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ModelViewer
                modelUrl={api.resolveUrl(job.download_url)}
                modelName={job.model_name}
              />
            </div>
            <div className="lg:col-span-4 space-y-5">
              <DownloadPanel job={job} />
              {job.preview_image_url && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs font-medium text-slate-400 mb-2">Source Image</p>
                  <img
                    src={api.resolveUrl(job.preview_image_url)}
                    alt="Source product"
                    className="max-h-40 mx-auto rounded-lg object-contain"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {job && job.status !== "succeeded" && <GenerationProgress job={job} />}
      </main>
    </div>
  );
}
