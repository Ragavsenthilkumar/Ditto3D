import { useCallback, useEffect, useRef, useState } from "react";
import { Box, FileBox, HardDrive, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { ModelViewer, type ModelStats } from "../components/ModelViewer";

const MAX_GLB_MB = 100;
const MAX_GLB_BYTES = MAX_GLB_MB * 1024 * 1024;
const GLB_EXT_RE = /\.glb$/i;

interface LocalModel {
  url: string;
  filename: string;
  sizeBytes: number;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function Viewer() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const [model, setModel] = useState<LocalModel | null>(null);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeActiveUrl();
    };
  }, [revokeActiveUrl]);

  const handleFileList = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];

    if (!GLB_EXT_RE.test(file.name)) {
      setError(`Unsupported file "${file.name}". Please select a .glb 3D model file.`);
      return;
    }
    if (file.size === 0 || file.size > MAX_GLB_BYTES) {
      setError(
        `Invalid file size for "${file.name}". GLB files must be between 1 byte and ${MAX_GLB_MB} MB.`
      );
      return;
    }

    setError(null);
    setStats(null);
    revokeActiveUrl();

    const objectUrl = URL.createObjectURL(file);
    activeUrlRef.current = objectUrl;
    setModel({
      url: objectUrl,
      filename: file.name,
      sizeBytes: file.size,
    });
  };

  const handleClear = () => {
    revokeActiveUrl();
    setModel(null);
    setStats(null);
    setError(null);
  };

  return (
    <div className="max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
            3D GLB Viewer
          </h1>
          <p className="mt-1 text-sm text-[#A8A298]">
            Inspect local .glb 3D models directly in your browser without uploading.
          </p>
        </div>

        {model && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#24211E] px-4 py-2 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#D9B68C]" />
              Replace Model
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-2 rounded-full border border-[#A85A52]/35 bg-[#8E443D]/15 px-4 py-2 text-xs font-medium text-[#E6A49E] hover:bg-[#8E443D]/25 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".glb,model/gltf-binary"
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = "";
        }}
      />

      {error && (
        <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-4 py-3 text-sm text-[#E6A49E]">
          {error}
        </div>
      )}

      {!model ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFileList(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition-all min-h-[380px] cursor-pointer ${
            dragging
              ? "border-[#D9B68C] bg-[#D9B68C]/10"
              : "border-white/[0.14] bg-[#191715] hover:border-[#D9B68C]/45"
          }`}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#22201D] text-[#D9B68C]">
            <UploadCloud className="h-6 w-6" strokeWidth={1.7} />
          </div>

          <h2 className="text-base font-semibold text-[#F4F0EA]">
            Drag &amp; drop your .glb file here
          </h2>
          <p className="mt-1 text-xs text-[#A8A298]">
            or click to browse from your computer
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="mt-5 rounded-full bg-[#D9B68C] px-6 py-2.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
          >
            Choose GLB File
          </button>

          <p className="mt-5 text-[11px] text-[#78726A]">
            Supported format: .glb &nbsp;|&nbsp; Max size: {MAX_GLB_MB} MB
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div
            className="lg:col-span-8"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFileList(e.dataTransfer.files);
            }}
          >
            <div className={dragging ? "rounded-3xl ring-2 ring-[#D9B68C]" : ""}>
              <ModelViewer
                modelUrl={model.url}
                modelName={model.filename}
                onModelStats={setStats}
              />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#D9B68C]" />
                <h2 className="text-sm font-semibold text-[#F4F0EA]">Model Details</h2>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-[#8E877D]">
                    <FileBox className="h-3.5 w-3.5" />
                    Filename
                  </span>
                  <span
                    title={model.filename}
                    className="truncate font-medium text-[#F4F0EA] max-w-[190px] text-right"
                  >
                    {model.filename}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-[#8E877D]">
                    <HardDrive className="h-3.5 w-3.5" />
                    File Size
                  </span>
                  <span className="font-medium text-[#F4F0EA]">
                    {formatFileSize(model.sizeBytes)}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-white/[0.06] grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[#141311] px-3 py-2.5">
                    <span className="text-[#78726A] block">Vertices</span>
                    <span className="font-medium text-[#D8D1C7]">
                      {stats ? stats.vertices.toLocaleString() : "Loading..."}
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#141311] px-3 py-2.5">
                    <span className="text-[#78726A] block">Faces</span>
                    <span className="font-medium text-[#D8D1C7]">
                      {stats ? stats.faces.toLocaleString() : "Loading..."}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-4 text-xs text-[#A8A298] leading-relaxed">
              Drop another <code className="text-[#F4F0EA]">.glb</code> file onto the
              viewer at any time to replace the current model. All files stay locally in
              your browser.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
