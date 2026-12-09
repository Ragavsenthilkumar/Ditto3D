import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers, Loader2, Sparkles, SlidersHorizontal, Eye, Download } from "lucide-react";
import { BatchDownloadPanel } from "../components/DownloadPanel";
import { GenerationProgress } from "../components/GenerationProgress";
import { ImagePreview } from "../components/ImagePreview";
import { ImageUploader } from "../components/ImageUploader";
import { Sidebar } from "../components/Sidebar";
import { StatusIndicator } from "../components/StatusIndicator";
import { api } from "../services/api";
import type {
  BatchGenerationResponse,
  GenerationJobResponse,
  UploadResponse,
} from "../types/api";

interface SelectedItem {
  file: File;
  localUrl: string;
  upload?: UploadResponse;
}

export function Generate() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [items, setItems] = useState<SelectedItem[]>([]);
  const [modelName, setModelName] = useState("");
  const [chunkSize, setChunkSize] = useState(4096);
  const [mcResolution, setMcResolution] = useState(256);
  const [foregroundRatio, setForegroundRatio] = useState(0.85);
  const [removeBackground, setRemoveBackground] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<GenerationJobResponse | null>(null);
  const [activeBatch, setActiveBatch] = useState<BatchGenerationResponse | null>(null);

  const isProcessing =
    submitting ||
    activeJob?.status === "queued" ||
    activeJob?.status === "running" ||
    activeBatch?.status === "queued" ||
    activeBatch?.status === "running";

  useEffect(() => {
    if (!activeJob || (activeJob.status !== "queued" && activeJob.status !== "running")) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await api.getJobStatus(activeJob.job_id);
        setActiveJob(updated);
        if (updated.status === "succeeded") {
          clearInterval(timer);
          navigate(`/results/${updated.job_id}`);
        } else if (updated.status === "failed") {
          clearInterval(timer);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to poll job status");
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [activeJob, navigate]);

  useEffect(() => {
    if (!activeBatch || (activeBatch.status !== "queued" && activeBatch.status !== "running")) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await api.getBatchStatus(activeBatch.batch_id);
        setActiveBatch(updated);
        if (updated.status === "succeeded" || updated.status === "failed") {
          clearInterval(timer);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to poll batch status");
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeBatch]);

  const handleFilesSelected = (files: File[]) => {
    setError(null);
    setActiveJob(null);
    setActiveBatch(null);
    const next: SelectedItem[] = files.map((file) => ({
      file,
      localUrl: URL.createObjectURL(file),
    }));
    if (mode === "single") {
      setItems([next[0]]);
      if (!modelName) {
        setModelName(`Ditto3D_${next[0].file.name.replace(/\.[^.]+$/, "")}`);
      }
    } else {
      setItems((prev) => [...prev, ...next]);
    }
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerate = async () => {
    if (items.length === 0 || isProcessing) return;
    setError(null);
    setSubmitting(true);

    try {
      const uploadedIds: string[] = [];
      const updatedItems = [...items];

      for (let i = 0; i < updatedItems.length; i++) {
        if (!updatedItems[i].upload) {
          const uploaded = await api.uploadImage(updatedItems[i].file);
          updatedItems[i] = { ...updatedItems[i], upload: uploaded };
        }
        uploadedIds.push(updatedItems[i].upload!.upload_id);
      }
      setItems(updatedItems);

      if (mode === "single") {
        const job = await api.startGeneration(uploadedIds[0], {
          model_name: modelName.trim() || undefined,
          chunk_size: chunkSize,
          mc_resolution: mcResolution,
          foreground_ratio: foregroundRatio,
          remove_background: removeBackground,
        });
        setActiveJob(job);
      } else {
        const batch = await api.startBatchGeneration(uploadedIds, {
          chunk_size: chunkSize,
          mc_resolution: mcResolution,
          foreground_ratio: foregroundRatio,
          remove_background: removeBackground,
        });
        setActiveBatch(batch);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start generation");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex gap-8">
      <Sidebar />

      <main className="flex-1 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Generate 3D Model</h1>
            <p className="mt-1 text-sm text-slate-400">
              Upload one or multiple product images to run TripoSR 3D reconstruction.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => {
                setMode("single");
                setItems((prev) => prev.slice(0, 1));
                setActiveBatch(null);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                mode === "single"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Single Image
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => {
                setMode("batch");
                setActiveJob(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                mode === "batch"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Batch Mode
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            {(mode === "batch" || items.length === 0) && (
              <ImageUploader
                multiple={mode === "batch"}
                disabled={isProcessing}
                onFilesSelected={handleFilesSelected}
                onValidationError={setError}
              />
            )}

            {items.length > 0 && (
              <div className={mode === "batch" ? "grid gap-4 sm:grid-cols-2" : ""}>
                {items.map((item, idx) => (
                  <ImagePreview
                    key={`${item.file.name}-${idx}`}
                    src={item.localUrl}
                    filename={item.file.name}
                    dimensions={
                      item.upload ? `${item.upload.width}×${item.upload.height}` : undefined
                    }
                    sizeLabel={`${(item.file.size / 1024).toFixed(0)} KB`}
                    disabled={isProcessing}
                    onRemove={() => removeItem(idx)}
                    onReplace={
                      mode === "single"
                        ? () => {
                            setItems([]);
                            setActiveJob(null);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5">
              <h2 className="text-base font-semibold text-white">Reconstruction Settings</h2>

              {mode === "single" && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Model Name
                  </label>
                  <input
                    type="text"
                    value={modelName}
                    disabled={isProcessing}
                    onChange={(e) => setModelName(e.target.value)}
                    placeholder="Ditto3D_Product"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-white">Remove Background</p>
                  <p className="text-xs text-slate-400">Uses rembg segmentation</p>
                </div>
                <input
                  type="checkbox"
                  checked={removeBackground}
                  disabled={isProcessing}
                  onChange={(e) => setRemoveBackground(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showAdvanced ? "Hide" : "Show"} TripoSR Parameters
              </button>

              {showAdvanced && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300">MC Resolution</span>
                    <select
                      value={mcResolution}
                      disabled={isProcessing}
                      onChange={(e) => setMcResolution(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white"
                    >
                      <option value={128}>128 (Fast)</option>
                      <option value={256}>256 (Verified Default)</option>
                      <option value={320}>320 (High Detail)</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300">Chunk Size</span>
                    <select
                      value={chunkSize}
                      disabled={isProcessing}
                      onChange={(e) => setChunkSize(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white"
                    >
                      <option value={2048}>2048 (Low VRAM)</option>
                      <option value={4096}>4096 (Verified Default)</option>
                      <option value={8192}>8192 (High VRAM)</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300">Foreground Ratio ({foregroundRatio})</span>
                    <input
                      type="range"
                      min="0.6"
                      max="0.95"
                      step="0.05"
                      value={foregroundRatio}
                      disabled={isProcessing}
                      onChange={(e) => setForegroundRatio(Number(e.target.value))}
                      className="accent-indigo-600"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={items.length === 0 || isProcessing}
                onClick={handleGenerate}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reconstructing 3D Model...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {mode === "single"
                      ? "Generate 3D Model"
                      : `Generate ${items.length || ""} 3D Models`}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Single Job Status */}
        {activeJob && (
          <GenerationProgress job={activeJob} onRetry={handleGenerate} />
        )}

        {/* Batch Job Status */}
        {activeBatch && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-slate-400">{activeBatch.batch_id}</p>
                <h3 className="text-lg font-semibold text-white">
                  Batch Reconstruction ({activeBatch.completed}/{activeBatch.total} completed)
                </h3>
              </div>
              <StatusIndicator status={activeBatch.status} />
            </div>

            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
              {activeBatch.items.map((item) => (
                <div
                  key={item.job_id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{item.model_name}</p>
                    <p className="text-xs text-slate-400">{item.stage}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusIndicator status={item.status} />
                    {item.status === "succeeded" && (
                      <>
                        <Link
                          to={`/results/${item.job_id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View 3D
                        </Link>
                        {item.download_url && (
                          <a
                            href={api.resolveUrl(item.download_url)}
                            download
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            GLB
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {activeBatch.zip_available && (
              <BatchDownloadPanel
                zipUrl={activeBatch.zip_download_url}
                reportUrl={activeBatch.report_url}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
