import { Sidebar } from "../components/Sidebar";
import { Box, Cpu, Layers, ShieldCheck } from "lucide-react";

export function About() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex gap-8">
      <Sidebar />

      <main className="flex-1 min-w-0 space-y-8">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 space-y-4">
          <h1 className="text-3xl font-bold text-white">About Ditto3D</h1>
          <p className="text-slate-300 leading-relaxed">
            Ditto3D is a modular AI Image-to-3D reconstruction platform that converts
            single or batched 2D product images into interactive, standard GLB 3D meshes.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
            <Cpu className="h-6 w-6 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">Ditto3D Neural Pipeline</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Built on the open-source TripoSR feed-forward 3D reconstruction model
              (Stability AI &amp; Tripo AI / VAST-AI-Research), Ditto3D executes
              CUDA-accelerated triplane reconstruction and Marching Cubes isosurface
              extraction via TorchMCubes.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
            <Layers className="h-6 w-6 text-sky-400" />
            <h2 className="text-lg font-semibold text-white">Automated Preprocessing</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Uploaded JPG, JPEG, and PNG images undergo format and resolution validation
              followed by optional background removal using rembg and foreground ratio
              normalization (default 0.85).
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">Geometry Validation</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Every generated GLB is inspected with Trimesh to verify non-empty vertices
              and faces, winding consistency, connected components, and bounding extents
              before it is delivered to the viewer or download endpoint.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
            <Box className="h-6 w-6 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">Attribution & Licensing</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Ditto3D preserves the original TripoSR upstream source, license, and
              required technical attribution. Pretrained weights are sourced from{" "}
              <code className="text-slate-300">stabilityai/TripoSR</code>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
