import { Link } from "react-router-dom";
import { Download, Eye, Trash2, Box } from "lucide-react";
import { api } from "../services/api";
import type { HistoryItem } from "../types/api";
import { StatusIndicator } from "./StatusIndicator";

interface ModelCardProps {
  item: HistoryItem;
  onDelete?: (jobId: string) => void;
}

export function ModelCard({ item, onDelete }: ModelCardProps) {
  const previewUrl = api.resolveUrl(item.preview_image_url);
  const downloadUrl = api.resolveUrl(item.download_url);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 hover:border-slate-700 transition-all">
      <div className="relative aspect-video bg-slate-950 flex items-center justify-center overflow-hidden">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={item.model_name}
            className="h-full w-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <Box className="h-10 w-10 text-slate-700" />
        )}
        <div className="absolute top-2.5 right-2.5">
          <StatusIndicator status={item.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div>
          <h3 className="truncate text-sm font-semibold text-white">{item.model_name}</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {new Date(item.created_at).toLocaleString()}
          </p>
          {item.mesh_info && (
            <p className="mt-1.5 text-xs text-slate-400">
              {item.mesh_info.vertices.toLocaleString()} verts •{" "}
              {item.mesh_info.faces.toLocaleString()} faces •{" "}
              {item.glb_size_mb ? `${item.glb_size_mb.toFixed(3)} MB` : "GLB"}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
          {item.status === "succeeded" && (
            <>
              <Link
                to={`/results/${item.job_id}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                3D View
              </Link>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  GLB
                </a>
              )}
            </>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.job_id)}
              title="Delete generation"
              className="inline-flex items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
