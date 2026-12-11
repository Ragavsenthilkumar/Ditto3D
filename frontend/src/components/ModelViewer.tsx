import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  Box,
  Grid3x3,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface ModelStats {
  vertices: number;
  faces: number;
}

interface ModelViewerProps {
  modelUrl: string;
  modelName?: string;
  onModelStats?: (stats: ModelStats) => void;
}

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "alphaMap",
  "bumpMap",
  "displacementMap",
  "envMap",
  "lightMap",
] as const;

function disposeMaterial(mat: THREE.Material) {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = record[key];
    if (tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  mat.dispose();
}

function disposeObject3D(root: THREE.Object3D | null) {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(mesh.material);
      }
    }
  });
}

function extractModelStats(root: THREE.Object3D): ModelStats {
  let vertices = 0;
  let faces = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute("position");
    const vertCount = pos ? pos.count : 0;
    vertices += vertCount;
    if (mesh.geometry.index) {
      faces += Math.floor(mesh.geometry.index.count / 3);
    } else {
      faces += Math.floor(vertCount / 3);
    }
  });
  return { vertices, faces };
}

function applyWireframeToObject(root: THREE.Object3D | null, enabled: boolean) {
  if (!root) return;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if ("wireframe" in m) (m as THREE.MeshStandardMaterial).wireframe = enabled;
        });
      } else if (mat && "wireframe" in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    }
  });
}

export function ModelViewer({ modelUrl, modelName, onModelStats }: ModelViewerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const floorRef = useRef<THREE.Mesh | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const defaultCameraPosRef = useRef(new THREE.Vector3(1.9, 1.25, 2.3));
  const defaultTargetRef = useRef(new THREE.Vector3(0, 0, 0));
  const zoomBoundsRef = useRef({ min: 0.4, max: 10 });
  const wireframeRef = useRef(false);
  const onModelStatsRef = useRef(onModelStats);
  onModelStatsRef.current = onModelStats;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  wireframeRef.current = wireframe;

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(defaultCameraPosRef.current);
    controlsRef.current.target.copy(defaultTargetRef.current);
    controlsRef.current.update();
  };

  const zoomCamera = (factor: number) => {
    if (!cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const target = controlsRef.current.target;
    const offset = camera.position.clone().sub(target);
    const { min, max } = zoomBoundsRef.current;
    const nextLength = THREE.MathUtils.clamp(offset.length() * factor, min, max);
    offset.setLength(nextLength);
    camera.position.copy(target).add(offset);
    controlsRef.current.update();
  };

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen is blocked by browser policy
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setLoading(true);
    setError(null);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#161412");
    scene.fog = new THREE.FogExp2("#161412", 0.075);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.01, 100);
    camera.position.set(1.9, 1.25, 2.3);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.5;
    controls.maxDistance = 10;
    controls.maxPolarAngle = Math.PI * 0.55;
    controlsRef.current = controls;

    // Warm studio lighting (never alters model geometry)
    const ambient = new THREE.AmbientLight(0xf6efe6, 0.75);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xfff4e4, 0x26211c, 0.55);
    scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff1dc, 28, 18, Math.PI / 4, 0.55, 1.4);
    keySpot.position.set(3.2, 4.8, 3.6);
    keySpot.castShadow = true;
    keySpot.shadow.mapSize.width = 1024;
    keySpot.shadow.mapSize.height = 1024;
    keySpot.shadow.bias = -0.0005;
    scene.add(keySpot);

    const fillLight = new THREE.DirectionalLight(0xd9ccb9, 0.65);
    fillLight.position.set(-4, 2.2, -1.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe2c29b, 0.55);
    rimLight.position.set(0.5, 2.5, -4);
    scene.add(rimLight);

    // Subtle matte studio floor & pedestal disc
    const floorGeo = new THREE.CircleGeometry(6, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1b1815,
      roughness: 0.92,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.82;
    floor.receiveShadow = true;
    scene.add(floor);
    floorRef.current = floor;

    const grid = new THREE.GridHelper(5, 20, 0x4a4239, 0x2a2520);
    grid.position.y = -0.815;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    const loader = new GLTFLoader();
    let disposed = false;

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.55 / maxDim;
        root.scale.setScalar(scale);
        root.position.sub(center.multiplyScalar(scale));

        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        // Position studio floor & grid right beneath the model
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = new THREE.Vector3();
        const sphere = new THREE.Sphere();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getBoundingSphere(sphere);

        if (floorRef.current) {
          floorRef.current.position.y = scaledBox.min.y - 0.015;
        }
        if (gridRef.current) {
          gridRef.current.position.y = scaledBox.min.y - 0.012;
        }

        // Adapt camera framing and zoom bounds to the actual model bounding sphere
        const radius = Math.max(sphere.radius, 0.25);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const fitDistance = THREE.MathUtils.clamp(
          (radius / Math.sin(fovRad / 2)) * 1.28,
          1.2,
          6.5
        );
        const camDir = new THREE.Vector3(0.72, 0.46, 0.88).normalize();
        const fittedPos = scaledCenter.clone().addScaledVector(camDir, fitDistance);

        defaultCameraPosRef.current.copy(fittedPos);
        defaultTargetRef.current.copy(scaledCenter);
        zoomBoundsRef.current = {
          min: Math.max(0.25, radius * 0.45),
          max: Math.max(6, radius * 6),
        };

        controls.minDistance = zoomBoundsRef.current.min;
        controls.maxDistance = zoomBoundsRef.current.max;
        camera.position.copy(fittedPos);
        controls.target.copy(scaledCenter);
        controls.update();

        applyWireframeToObject(root, wireframeRef.current);
        scene.add(root);
        modelGroupRef.current = root;
        onModelStatsRef.current?.(extractModelStats(root));
        setLoading(false);
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error("GLB load error:", err);
        setError("Failed to load the 3D GLB model.");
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
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeObject3D(modelGroupRef.current);
        modelGroupRef.current = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      grid.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  useEffect(() => {
    applyWireframeToObject(modelGroupRef.current, wireframe);
  }, [wireframe]);

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#161412] ${
        isFullscreen
          ? "h-screen w-screen rounded-none"
          : "h-[380px] sm:h-[520px] lg:h-[580px] w-full"
      }`}
    >
      {/* WebGL Canvas */}
      <div ref={containerRef} className="h-full w-full" aria-label={modelName || "3D Model Viewer"} />

      {/* Top-Right Solid / Wireframe Toggle */}
      <div className="absolute top-4 right-4 z-10 inline-flex rounded-xl border border-white/[0.1] bg-[#1B1916]/90 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setWireframe(false)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${!wireframe
              ? "bg-[#D9B68C] text-[#181614]"
              : "text-[#B8B1A6] hover:text-[#F4F0EA]"
            }`}
        >
          <Box className="h-3.5 w-3.5" />
          Solid
        </button>
        <button
          type="button"
          onClick={() => setWireframe(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${wireframe
              ? "bg-[#D9B68C] text-[#181614]"
              : "text-[#B8B1A6] hover:text-[#F4F0EA]"
            }`}
        >
          <Grid3x3 className="h-3.5 w-3.5" />
          Wireframe
        </button>
      </div>

      {/* Left Vertical Studio Toolbar */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5 rounded-2xl border border-white/[0.1] bg-[#1B1916]/90 p-1.5 backdrop-blur-md">
        <span
          title="Orbit / Pan Active"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#D9B68C] bg-[#26221E]"
        >
          <Move className="h-4 w-4" />
        </span>
        <button
          type="button"
          onClick={resetCamera}
          title="Reset Camera"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#C8C0B4] hover:bg-[#26221E] hover:text-[#F4F0EA] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomCamera(0.82)}
          title="Zoom In"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#C8C0B4] hover:bg-[#26221E] hover:text-[#F4F0EA] transition-colors cursor-pointer"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomCamera(1.22)}
          title="Zoom Out"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#C8C0B4] hover:bg-[#26221E] hover:text-[#F4F0EA] transition-colors cursor-pointer"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowGrid((v) => !v)}
          title="Toggle Studio Grid"
          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${showGrid
              ? "bg-[#D9B68C] text-[#181614]"
              : "text-[#C8C0B4] hover:bg-[#26221E] hover:text-[#F4F0EA]"
            }`}
        >
          <Grid3x3 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#C8C0B4] hover:bg-[#26221E] hover:text-[#F4F0EA] transition-colors cursor-pointer"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Bottom Controls Legend */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-3 rounded-full border border-white/[0.09] bg-[#1B1916]/85 px-4 py-1.5 text-[11px] text-[#C8C0B4] backdrop-blur-md whitespace-nowrap">
        <span>Drag to rotate</span>
        <span className="text-[#5C554C]">|</span>
        <span>Scroll to zoom</span>
        <span className="text-[#5C554C]">|</span>
        <span>Right-click to pan</span>
      </div>

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#161412]/85 backdrop-blur-xs">
          <Loader2 className="h-8 w-8 animate-spin text-[#D9B68C]" />
          <p className="mt-3 text-sm text-[#D8D1C7]">Loading 3D GLB mesh...</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#161412]/92 p-6 text-center">
          <p className="text-sm font-medium text-[#E6A49E]">{error}</p>
        </div>
      )}
    </div>
  );
}
