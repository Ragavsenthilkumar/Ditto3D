"""Mesh geometry loading and validation using Trimesh."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

from app.schemas.responses import MeshInfo


class MeshService:
    """Validates generated GLB meshes and extracts geometry diagnostics."""

    @staticmethod
    def validate_glb(glb_path: Path) -> MeshInfo:
        """Load a GLB file and verify it contains valid triangular geometry."""
        import trimesh

        if not glb_path.is_file():
            raise FileNotFoundError(f"GLB file not found: {glb_path}")

        loaded = trimesh.load(str(glb_path), force="scene", process=False)
        mesh: Optional[trimesh.Trimesh] = None

        if isinstance(loaded, trimesh.Scene):
            geometries = [
                g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)
            ]
            if geometries:
                mesh = (
                    geometries[0]
                    if len(geometries) == 1
                    else trimesh.util.concatenate(geometries)
                )
        elif isinstance(loaded, trimesh.Trimesh):
            mesh = loaded

        if mesh is None or not isinstance(mesh, trimesh.Trimesh):
            raise ValueError("Generated GLB does not contain a valid triangular mesh.")

        if len(mesh.vertices) == 0 or len(mesh.faces) == 0:
            raise ValueError("Generated GLB contains empty geometry (0 vertices or faces).")

        # Note: Do not reject non-watertight meshes (verified TripoSR models may be non-watertight).
        try:
            components = len(mesh.split(only_watertight=False))
        except Exception:
            components = None

        return MeshInfo(
            vertices=int(len(mesh.vertices)),
            faces=int(len(mesh.faces)),
            watertight=bool(mesh.is_watertight),
            winding_consistent=bool(mesh.is_winding_consistent),
            euler_number=int(mesh.euler_number) if mesh.euler_number is not None else None,
            connected_components=components,
            bounds=mesh.bounds.tolist() if mesh.bounds is not None else None,
            extents=mesh.extents.tolist() if mesh.extents is not None else None,
            surface_area=round(float(mesh.area), 6),
            volume=round(float(mesh.volume), 6),
        )
