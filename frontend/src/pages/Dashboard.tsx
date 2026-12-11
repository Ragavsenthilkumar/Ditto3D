import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Box, Download, Eye, Loader2, PlusSquare } from "lucide-react";
import { StatusIndicator } from "../components/StatusIndicator";
import { api } from "../services/api";
import type { HealthResponse, HistoryListResponse } from "../types/api";
import { downloadFileFromApi } from "../utils/download";

interface DashboardProps {
  health: HealthResponse | null;
}

export function Dashboard({ health }: DashboardProps) {
  const [history, setHistory] = useState<HistoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await api.getHistory();
      setHistory(data);
    } catch {
      // backend may be offline; keep empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDownload = async (jobId: string, url: string, modelName: string) => {
    setDownloadError(null);
    setDownloadingId(jobId);
    try {
      await downloadFileFromApi(url, `${modelName}.glb`);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Failed to download GLB model."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const recentItems = history?.items.slice(0, 5) ?? [];

  return (
    <div className="max-w-6xl space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#1C1A18] min-h-[240px] flex items-center">
        <img
          src="/studio-showcase.jpg"
          alt="3D Studio Showcase"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A1816] via-[#1A1816]/90 to-transparent" />

        <div className="relative z-10 max-w-xl p-7 sm:p-10 space-y-4">
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F0EA] leading-tight">
            Create 3D Models
            <br />
            from Images
          </h1>
          <p className="text-sm text-[#B8B1A6] max-w-md leading-relaxed">
            Upload a product image, generate a detailed 3D GLB model with Ditto3D,
            inspect it in the studio viewer, and download it.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-4">
            <Link
              to="/generate"
              className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-6 py-3 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors shadow-sm"
            >
              Create 3D
              <ArrowRight className="h-4 w-4" />
            </Link>
            {health && (
              <span className="text-xs text-[#A8A298]">
                Engine:{" "}
                <span className="text-[#F4F0EA]">
                  {health.cuda_available ? health.gpu_name || "CUDA GPU" : "CPU Mode"}
                </span>
              </span>
            )}
          </div>
        </div>
      </section>

      {downloadError && (
        <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-4 py-3 text-xs text-[#E6A49E]">
          {downloadError}
        </div>
      )}

      {/* Recent Models */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#F4F0EA]">Recent Models</h2>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9B68C] hover:text-[#E2C29B] transition-colors"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-10 text-center text-sm text-[#A8A298]">
            Loading recent models...
          </div>
        ) : recentItems.length > 0 ? (
          <div className="space-y-3">
            {recentItems.map((item) => {
              const thumb = api.resolveUrl(item.preview_image_url);
              const dateStr = new Date(item.created_at).toLocaleDateString(
                undefined,
                { month: "short", day: "numeric", year: "numeric" }
              );

              return (
                <div
                  key={item.job_id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#1C1A18] px-4 py-3.5 hover:border-white/[0.15] transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#141311] flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.model_name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <Box className="h-5 w-5 text-[#5C554C]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F4F0EA]">
                        {item.model_name}.glb
                      </p>
                      <p className="mt-0.5 text-xs text-[#A8A298]">
                        {dateStr}
                        {item.glb_size_mb != null
                          ? ` • ${item.glb_size_mb.toFixed(2)} MB`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 ml-auto">
                    <StatusIndicator status={item.status} />

                    {item.status === "succeeded" && (
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/results/${item.job_id}`}
                          title="View in 3D Studio"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#24211E] text-[#D8D1C7] hover:border-[#D9B68C]/50 hover:text-[#D9B68C] transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {item.download_url && (
                          <button
                            type="button"
                            disabled={downloadingId === item.job_id}
                            onClick={() =>
                              handleDownload(
                                item.job_id,
                                item.download_url!,
                                item.model_name
                              )
                            }
                            title="Download GLB Model"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#24211E] text-[#D8D1C7] hover:border-[#D9B68C]/50 hover:text-[#D9B68C] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {downloadingId === item.job_id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#191715] p-12 text-center space-y-3">
            <PlusSquare className="mx-auto h-8 w-8 text-[#D9B68C]" strokeWidth={1.6} />
            <p className="text-sm font-medium text-[#F4F0EA]">
              No 3D models generated yet
            </p>
            <p className="text-xs text-[#A8A298]">
              Upload a JPG or PNG product image to create your first 3D asset.
            </p>
            <Link
              to="/generate"
              className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-5 py-2.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors"
            >
              Create 3D
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
