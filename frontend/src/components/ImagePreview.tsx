import { RefreshCw, Trash2 } from "lucide-react";

interface ImagePreviewProps {
  src: string;
  filename: string;
  dimensions?: string;
  sizeLabel?: string;
  disabled?: boolean;
  onRemove?: () => void;
  onReplace?: () => void;
}

export function ImagePreview({
  src,
  filename,
  dimensions,
  sizeLabel,
  disabled = false,
  onRemove,
  onReplace,
}: ImagePreviewProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
      <div className="relative aspect-square max-h-72 w-full bg-slate-950 flex items-center justify-center p-4">
        <img
          src={src}
          alt={filename}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white">{filename}</p>
          <p className="text-xs text-slate-400">
            {[dimensions, sizeLabel].filter(Boolean).join(" • ")}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onReplace && (
            <button
              type="button"
              disabled={disabled}
              onClick={onReplace}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Replace
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRemove}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
