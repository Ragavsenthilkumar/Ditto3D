import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Loader2 } from "lucide-react";
import { DownloadPanel } from "../components/DownloadPanel";
import { GenerationProgress } from "../components/GenerationProgress";
import { ModelViewer } from "../components/ModelViewer";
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
    <div className="max-w-7xl space-y-5">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8A298]">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-[#D8D1C7] hover:text-[#D9B68C] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          My Models
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[#5C554C]" />
        <span className="font-medium text-[#F4F0EA]">Model Preview</span>
        {job?.model_name && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-[#5C554C]" />
            <span className="truncate text-[#A8A298]">{job.model_name}</span>
          </>
        )}
      </div>

      {loading && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#1C1A18] p-20 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#D9B68C]" />
          <p className="mt-3 text-sm text-[#A8A298]">
            Loading 3D model workspace...
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#A85A52]/40 bg-[#8E443D]/15 p-6 text-sm text-[#E6A49E]">
          {error}
        </div>
      )}

      {job && job.status === "succeeded" && job.download_url && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8">
            <ModelViewer
              modelUrl={api.resolveUrl(job.download_url)}
              modelName={job.model_name}
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <DownloadPanel job={job} />

            {job.preview_image_url && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-4">
                <p className="text-xs font-medium text-[#A8A298] mb-2.5">
                  Source Reference Image
                </p>
                <div className="rounded-xl bg-[#141311] p-2 border border-white/[0.05]">
                  <img
                    src={api.resolveUrl(job.preview_image_url)}
                    alt="Source product"
                    className="max-h-32 mx-auto rounded-lg object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {job && job.status !== "succeeded" && <GenerationProgress job={job} />}
    </div>
  );
}
