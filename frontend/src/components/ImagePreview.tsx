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
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1C1A18]">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <span className="text-xs font-semibold text-[#F4F0EA]">Image Preview</span>
        <div className="flex items-center gap-1.5">
          {onReplace && (
            <button
              type="button"
              disabled={disabled}
              onClick={onReplace}
              title="Replace image"
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#24211E] px-2.5 py-1 text-[11px] font-medium text-[#D8D1C7] hover:text-[#F4F0EA] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Replace
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRemove}
              title="Remove image"
              className="inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#24211E] p-1.5 text-[#A8A298] hover:text-[#E6A49E] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative aspect-[4/3] w-full bg-[#141311] flex items-center justify-center p-4">
        <img
          src={src}
          alt={filename}
          className="max-h-full max-w-full rounded-xl object-contain"
        />
      </div>

      <div className="border-t border-white/[0.06] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-medium text-[#F4F0EA]">{filename}</span>
        <span className="shrink-0 text-[#8E877D]">
          {[dimensions, sizeLabel].filter(Boolean).join(" • ")}
        </span>
      </div>
    </div>
  );
}
