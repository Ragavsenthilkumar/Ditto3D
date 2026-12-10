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
const MAX_FILE_MB = 25;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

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
    const formatErrors: string[] = [];
    const sizeErrors: string[] = [];

    for (const file of Array.from(fileList)) {
      const validType = ALLOWED_TYPES.has(file.type) || ALLOWED_EXTS.test(file.name);
      if (!validType) {
        formatErrors.push(file.name);
        continue;
      }
      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        sizeErrors.push(file.name);
        continue;
      }
      valid.push(file);
    }

    if (onValidationError) {
      if (formatErrors.length > 0) {
        onValidationError(
          `Unsupported format for: ${formatErrors.join(", ")}. Please upload JPG, JPEG, or PNG images.`
        );
      } else if (sizeErrors.length > 0) {
        onValidationError(
          `File size invalid for: ${sizeErrors.join(", ")}. Images must be under ${MAX_FILE_MB} MB.`
        );
      }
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
      onClick={() => inputRef.current?.click()}
      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 sm:p-12 text-center transition-all min-h-[300px] ${
        dragging
          ? "border-[#D9B68C] bg-[#D9B68C]/10"
          : "border-white/[0.14] bg-[#191715] hover:border-[#D9B68C]/45"
      } ${disabled ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}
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

      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#22201D] text-[#D9B68C]">
        {multiple ? (
          <ImagePlus className="h-6 w-6" strokeWidth={1.7} />
        ) : (
          <UploadCloud className="h-6 w-6" strokeWidth={1.7} />
        )}
      </div>

      <h3 className="text-base font-semibold text-[#F4F0EA]">
        {multiple
          ? "Drag & drop your images here"
          : "Drag & drop your image here"}
      </h3>
      <p className="mt-1 text-xs text-[#A8A298]">or click to browse</p>

      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className="mt-5 rounded-full bg-[#D9B68C] px-6 py-2.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
      >
        Choose Image
      </button>

      <p className="mt-5 text-[11px] text-[#78726A]">
        Supported formats: JPG, JPEG, PNG &nbsp;|&nbsp; Max size: {MAX_FILE_MB} MB
      </p>
    </div>
  );
}
