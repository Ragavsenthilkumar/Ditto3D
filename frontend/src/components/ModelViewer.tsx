import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Grid3x3, Loader2, RotateCcw, Box } from "lucide-react";

interface ModelViewerProps {
  modelUrl: string;
  modelName?: string;
}

export function ModelViewer({ modelUrl, modelName }: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [wireframe, setWireframe] = useState(false);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(1.8, 1.3, 2.2);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setLoading(true);
    setError(null);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090d16");

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.01, 100);
    camera.position.set(1.8, 1.3, 2.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.4;
    controls.maxDistance = 12;
    controlsRef.current = controls;

    // Studio lighting for product meshes
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
    fillLight.position.set(-4, 2, -2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xc4b5fd, 0.7);
    rimLight.position.set(0, -3, -4);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(4, 16, 0x334155, 0x1e293b);
    grid.position.y = -0.8;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    const loader = new GLTFLoader();
    let disposed = false;

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.5 / maxDim;
        root.scale.setScalar(scale);
        root.position.sub(center.multiplyScalar(scale));

        // Align bottom near grid
        const scaledBox = new THREE.Box3().setFromObject(root);
        if (gridRef.current) {
          gridRef.current.position.y = scaledBox.min.y - 0.02;
        }

        scene.add(root);
        modelGroupRef.current = root;
        setLoading(false);
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error("GLB load error:", err);
        setError("Failed to load the generated 3D GLB model.");
        setLoading(false);
      }
    );

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    observer.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [modelUrl]);

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  useEffect(() => {
    if (!modelGroupRef.current) return;
    modelGroupRef.current.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if ("wireframe" in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
          });
        } else if (mat && "wireframe" in mat) {
          (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
        }
      }
    });
  }, [wireframe]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#090d16]">
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/60 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Box className="h-4 w-4 text-indigo-400" />
          <span className="font-medium">{modelName || "Ditto3D Interactive Viewer"}</span>
          <span className="hidden sm:inline text-slate-500">
            • Drag to rotate • Scroll to zoom • Right-drag to pan
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              showGrid
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                : "bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Grid3x3 className="inline h-3.5 w-3.5 mr-1" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              wireframe
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                : "bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            Wireframe
          </button>
          <button
            type="button"
            onClick={resetCamera}
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors"
          >
            <RotateCcw className="inline h-3.5 w-3.5 mr-1" />
            Reset
          </button>
        </div>
      </div>

      <div ref={containerRef} className="h-[460px] w-full" />

      {loading && (
        <div className="absolute inset-0 top-10 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-xs">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          <p className="mt-3 text-sm text-slate-300">Loading 3D GLB mesh...</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 top-10 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center">
          <p className="text-sm font-medium text-rose-300">{error}</p>
        </div>
      )}
    </div>
  );
}
