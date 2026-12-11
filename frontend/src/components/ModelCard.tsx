import { useState } from "react";
import { Link } from "react-router-dom";
import { Box, Download, Eye, Loader2, Trash2 } from "lucide-react";
import { api } from "../services/api";
import type { HistoryItem } from "../types/api";
import { downloadFileFromApi } from "../utils/download";
import { StatusIndicator } from "./StatusIndicator";

interface ModelCardProps {
  item: HistoryItem;
  onDelete?: (jobId: string) => void;
  onDownloadError?: (message: string) => void;
}

export function ModelCard({ item, onDelete, onDownloadError }: ModelCardProps) {
  const previewUrl = api.resolveUrl(item.preview_image_url);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!item.download_url || downloading) return;
    setDownloading(true);
    try {
      await downloadFileFromApi(item.download_url, `${item.model_name}.glb`);
    } catch (err) {
      onDownloadError?.(
        err instanceof Error ? err.message : "Failed to download GLB model."
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1C1A18] hover:border-white/[0.15] transition-all">
      <div className="relative aspect-video bg-[#141311] flex items-center justify-center overflow-hidden border-b border-white/[0.05]">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={item.model_name}
            className="h-full w-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <Box className="h-10 w-10 text-[#49433C]" />
        )}
        <div className="absolute top-3 right-3">
          <StatusIndicator status={item.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div>
          <h3 className="truncate text-sm font-semibold text-[#F4F0EA]">
            {item.model_name}
          </h3>
          <p className="mt-1 text-xs text-[#A8A298]">
            {new Date(item.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            {item.glb_size_mb != null ? ` • ${item.glb_size_mb.toFixed(2)} MB` : ""}
          </p>
          {item.mesh_info && (
            <p className="mt-1 text-[11px] text-[#78726A]">
              {item.mesh_info.vertices.toLocaleString()} verts •{" "}
              {item.mesh_info.faces.toLocaleString()} faces
            </p>
          )}
        </div>

        <div className="flex min-h-[45px] items-center gap-2 pt-3 border-t border-white/[0.06]">
          {item.status === "succeeded" && (
            <>
              <Link
                to={`/results/${item.job_id}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D9B68C] px-3 py-2 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                View 3D
              </Link>
              {item.download_url && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  title="Download GLB"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#24211E] px-3 py-2 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  GLB
                </button>
              )}
            </>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.job_id)}
              title="Delete model"
              className="inline-flex items-center justify-center rounded-xl border border-[#A85A52]/30 bg-[#8E443D]/15 p-2 text-[#E6A49E] hover:bg-[#8E443D]/25 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
