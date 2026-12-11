import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Download,
  Eye,
  Layers,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import { BatchDownloadPanel } from "../components/DownloadPanel";
import { GenerationProgress } from "../components/GenerationProgress";
import { ImagePreview } from "../components/ImagePreview";
import { ImageUploader } from "../components/ImageUploader";
import { StatusIndicator } from "../components/StatusIndicator";
import { api } from "../services/api";
import type {
  BatchGenerationResponse,
  GenerationJobResponse,
  UploadResponse,
} from "../types/api";
import { downloadFileFromApi } from "../utils/download";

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
  const itemsRef = useRef<SelectedItem[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.localUrl));
    };
  }, []);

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
      setItems((prev) => {
        prev.forEach((item) => URL.revokeObjectURL(item.localUrl));
        return [next[0]];
      });
      setModelName(`Ditto3D_${next[0].file.name.replace(/\.[^.]+$/, "")}`);
    } else {
      setItems((prev) => [...prev, ...next]);
    }
  };

  const removeItem = (idx: number) => {
    setItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.localUrl);
      return prev.filter((_, i) => i !== idx);
    });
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

  // Dedicated Page 4 Generation Progress View for single-model generation
  if (mode === "single" && (submitting || activeJob)) {
    return (
      <GenerationProgress
        job={activeJob}
        uploading={submitting && !activeJob}
        modelName={modelName}
        onRetry={handleGenerate}
        onBack={() => {
          setActiveJob(null);
          setSubmitting(false);
        }}
      />
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
            Create 3D Model
          </h1>
          <p className="mt-1 text-sm text-[#A8A298]">
            Upload an image (JPG, JPEG, or PNG) to generate a 3D model.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#191715] p-1">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => {
              setMode("single");
              setItems((prev) => {
                prev.slice(1).forEach((item) => URL.revokeObjectURL(item.localUrl));
                return prev.slice(0, 1);
              });
              setActiveBatch(null);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "single"
                ? "bg-[#D9B68C] text-[#181614]"
                : "text-[#A8A298] hover:text-[#F4F0EA]"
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "batch"
                ? "bg-[#D9B68C] text-[#181614]"
                : "text-[#A8A298] hover:text-[#F4F0EA]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Batch Mode
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-4 py-3 text-sm text-[#E6A49E]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Upload Workspace */}
        <div className="lg:col-span-7 space-y-5">
          {(mode === "batch" || items.length === 0) && (
            <ImageUploader
              multiple={mode === "batch"}
              disabled={isProcessing}
              onFilesSelected={handleFilesSelected}
              onValidationError={setError}
            />
          )}

          {mode === "batch" && items.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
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
                />
              ))}
            </div>
          )}

          {mode === "single" && items.length > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F4F0EA]">
                  Ready for 3D reconstruction
                </p>
                <p className="text-xs text-[#A8A298] mt-0.5">
                  Adjust optional Ditto3D parameters on the right or click Generate 3D.
                </p>
              </div>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() =>
                  setItems((prev) => {
                    prev.forEach((item) => URL.revokeObjectURL(item.localUrl));
                    return [];
                  })
                }
                className="rounded-full border border-white/[0.1] bg-[#24211E] px-4 py-2 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] transition-colors cursor-pointer shrink-0"
              >
                Upload Another
              </button>
            </div>
          )}
        </div>

        {/* Preview & Controls Column */}
        <div className="lg:col-span-5 space-y-5">
          {mode === "single" && items.length > 0 && (
            <ImagePreview
              src={items[0].localUrl}
              filename={items[0].file.name}
              dimensions={
                items[0].upload
                  ? `${items[0].upload.width}×${items[0].upload.height}`
                  : undefined
              }
              sizeLabel={`${(items[0].file.size / 1024).toFixed(0)} KB`}
              disabled={isProcessing}
              onRemove={() => removeItem(0)}
              onReplace={() => {
                setItems((prev) => {
                  prev.forEach((item) => URL.revokeObjectURL(item.localUrl));
                  return [];
                });
                setActiveJob(null);
              }}
            />
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 space-y-4">
            {mode === "single" && (
              <div>
                <label className="block text-xs font-medium text-[#A8A298] mb-1.5">
                  Model Name
                </label>
                <input
                  type="text"
                  value={modelName}
                  disabled={isProcessing}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="Ditto3D_Product"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#141311] px-3.5 py-2.5 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
                />
              </div>
            )}

            <label className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#141311] px-4 py-3 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#F4F0EA]">Remove Background</p>
                <p className="text-xs text-[#8E877D]">Automatic subject isolation</p>
              </div>
              <input
                type="checkbox"
                checked={removeBackground}
                disabled={isProcessing}
                onChange={(e) => setRemoveBackground(e.target.checked)}
                className="h-4 w-4 accent-[#D9B68C]"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A8A298] hover:text-[#F4F0EA] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showAdvanced ? "Hide" : "Show"} Ditto3D Parameters
            </button>

            {showAdvanced && (
              <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#141311] p-4 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#C8C0B4]">MC Resolution</span>
                  <select
                    value={mcResolution}
                    disabled={isProcessing}
                    onChange={(e) => setMcResolution(Number(e.target.value))}
                    className="rounded-lg border border-white/[0.1] bg-[#1C1A18] px-2.5 py-1.5 text-[#F4F0EA]"
                  >
                    <option value={128}>128 (Fast)</option>
                    <option value={256}>256 (Verified Default)</option>
                    <option value={320}>320 (High Detail)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#C8C0B4]">Chunk Size</span>
                  <select
                    value={chunkSize}
                    disabled={isProcessing}
                    onChange={(e) => setChunkSize(Number(e.target.value))}
                    className="rounded-lg border border-white/[0.1] bg-[#1C1A18] px-2.5 py-1.5 text-[#F4F0EA]"
                  >
                    <option value={2048}>2048 (Low VRAM)</option>
                    <option value={4096}>4096 (Verified Default)</option>
                    <option value={8192}>8192 (High VRAM)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#C8C0B4]">
                    Foreground Ratio ({foregroundRatio})
                  </span>
                  <input
                    type="range"
                    min="0.6"
                    max="0.95"
                    step="0.05"
                    value={foregroundRatio}
                    disabled={isProcessing}
                    onChange={(e) => setForegroundRatio(Number(e.target.value))}
                    className="accent-[#D9B68C]"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={items.length === 0 || isProcessing}
              onClick={handleGenerate}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D9B68C] px-6 py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting Generation...
                </>
              ) : (
                <>
                  {mode === "single"
                    ? "Generate 3D"
                    : `Generate ${items.length || ""} 3D Models`}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Batch Job Status */}
      {activeBatch && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#8E877D]">{activeBatch.batch_id}</p>
              <h3 className="text-lg font-semibold text-[#F4F0EA]">
                Batch Reconstruction ({activeBatch.completed}/{activeBatch.total} completed)
              </h3>
            </div>
            <StatusIndicator status={activeBatch.status} />
          </div>

          <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#141311]">
            {activeBatch.items.map((item) => (
              <div
                key={item.job_id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F4F0EA]">{item.model_name}</p>
                  <p className="truncate text-xs text-[#A8A298]">{item.stage}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusIndicator status={item.status} />
                  {item.status === "succeeded" && (
                    <>
                      <Link
                        to={`/results/${item.job_id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#D9B68C] px-3 py-1.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View 3D
                      </Link>
                      {item.download_url && (
                        <button
                          type="button"
                          onClick={() =>
                            void downloadFileFromApi(
                              item.download_url!,
                              `${item.model_name}.glb`
                            ).catch((e) =>
                              setError(e instanceof Error ? e.message : "Download failed")
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#24211E] px-3 py-1.5 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          GLB
                        </button>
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
    </div>
  );
}
