import { Link } from "react-router-dom";
import { ArrowRight, Box, Cpu, Download, Layers, Sparkles, UploadCloud } from "lucide-react";

const steps = [
  {
    icon: UploadCloud,
    title: "1. Upload Product Image",
    description:
      "Drop a JPG, JPEG, or PNG photo of any object. Ditto3D validates the image and prepares foreground segmentation.",
  },
  {
    icon: Cpu,
    title: "2. TripoSR AI Reconstruction",
    description:
      "Our GPU-accelerated TripoSR pipeline removes the background, predicts 3D geometry, and extracts a high-resolution mesh.",
  },
  {
    icon: Box,
    title: "3. Inspect & Download GLB",
    description:
      "Rotate, zoom, and inspect your reconstructed 3D model directly in the browser, then export as standard glTF/GLB or batch ZIP.",
  },
];

const showcaseSamples = [
  {
    name: "Studio Chair",
    size: "0.951 MB",
    stats: "24,937 vertices • 49,800 faces",
    tag: "Furniture",
  },
  {
    name: "Athletic Shoe",
    size: "1.390 MB",
    stats: "36,466 vertices • 72,785 faces",
    tag: "Footwear",
  },
  {
    name: "Collectible Toy",
    size: "2.645 MB",
    stats: "69,392 vertices • 138,532 faces",
    tag: "Product",
  },
];

export function Home() {
  return (
    <div className="space-y-24 pb-16">
      {/* Hero */}
      <section className="relative pt-16 sm:pt-24 text-center">
        <div className="mx-auto max-w-3xl px-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-300 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            Ditto3D • Powered by TripoSR & CUDA
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white">
            Turn Your Images Into 3D Models.
          </h1>
          <p className="mt-6 text-lg text-slate-400 leading-relaxed">
            Ditto3D transforms ordinary 2D product photographs into interactive,
            ready-to-use GLB 3D assets using genuine feed-forward neural
            reconstruction—complete with background removal, mesh validation,
            and batch export.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/generate"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition-colors"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">How Ditto3D Works</h2>
          <p className="mt-2 text-sm text-slate-400">
            End-to-end reconstruction from a single image to a validated 3D asset.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">{title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Benchmarks / Showcase */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-8 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-bold text-white">Verified Reconstruction Output</h2>
              <p className="mt-1 text-sm text-slate-400">
                Benchmarked outputs produced by Ditto3D&apos;s TripoSR pipeline at 256³ marching cubes resolution.
              </p>
            </div>
            <Link
              to="/generate"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              Try with your own image <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {showcaseSamples.map((sample) => (
              <div
                key={sample.name}
                className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                    {sample.tag}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{sample.size}</span>
                </div>
                <h3 className="text-base font-semibold text-white">{sample.name}</h3>
                <p className="text-xs text-slate-400">{sample.stats}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 flex gap-4">
          <Layers className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-white text-sm">Single & Batch Mode</h4>
            <p className="mt-1 text-xs text-slate-400">
              Generate one hero model or process an entire product catalog into a ZIP archive with JSON metrics.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 flex gap-4">
          <Box className="h-5 w-5 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-white text-sm">Interactive 3D Viewer</h4>
            <p className="mt-1 text-xs text-slate-400">
              Inspect genuine GLB geometry with orbit controls, wireframe mode, and studio lighting.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 flex gap-4">
          <Download className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-white text-sm">Validated GLB Export</h4>
            <p className="mt-1 text-xs text-slate-400">
              Every output is verified with Trimesh for vertex/face integrity before delivery.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 pt-8 text-center text-xs text-slate-500">
        <p>Ditto3D — AI Image-to-3D Reconstruction Platform • Powered by TripoSR</p>
      </footer>
    </div>
  );
}
