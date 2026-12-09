import { useRef, useState } from "react";
import { ImagePlus, UploadCloud } from "lucide-react";

interface ImageUploaderProps {
  multiple?: boolean;
  disabled?: boolean;
  onFilesSelected: (files: File[]) => void;
  onValidationError?: (message: string) => void;
}

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_EXTS = /\.(jpe?g|png)$/i;

export function ImageUploader({
  multiple = false,
  disabled = false,
  onFilesSelected,
  onValidationError,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const validateAndEmit = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid: File[] = [];
    const rejected: string[] = [];

    for (const file of Array.from(fileList)) {
      if (ALLOWED_TYPES.has(file.type) || ALLOWED_EXTS.test(file.name)) {
        valid.push(file);
      } else {
        rejected.push(file.name);
      }
    }

    if (rejected.length > 0 && onValidationError) {
      onValidationError(
        `Unsupported format for: ${rejected.join(", ")}. Please upload JPG, JPEG, or PNG images.`
      );
    }

    if (valid.length > 0) {
      onFilesSelected(multiple ? valid : [valid[0]]);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) validateAndEmit(e.dataTransfer.files);
      }}
      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
        dragging
          ? "border-indigo-400 bg-indigo-500/10"
          : "border-slate-700/80 bg-slate-900/40 hover:border-slate-600"
      } ${disabled ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        multiple={multiple}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          validateAndEmit(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
        {multiple ? <ImagePlus className="h-7 w-7" /> : <UploadCloud className="h-7 w-7" />}
      </div>

      <h3 className="text-base font-semibold text-white">
        {multiple ? "Drop product images here" : "Drop your product image here"}
      </h3>
      <p className="mt-1 text-sm text-slate-400">
        Supports JPG, JPEG, and PNG up to 25 MB
      </p>

      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className="mt-5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors"
      >
        Browse Files
      </button>
    </div>
  );
}
