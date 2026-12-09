"""Mesh geometry validation tests."""

import importlib.util
import pytest


@pytest.mark.skipif(
    importlib.util.find_spec("trimesh") is None,
    reason="trimesh is not installed in this Python environment",
)
def test_mesh_service_validates_glb(tmp_path):
    import trimesh
    from app.services.mesh_service import MeshService

    glb_path = tmp_path / "box.glb"
    box = trimesh.creation.box()
    glb_path.write_bytes(box.export(file_type="glb"))

    info = MeshService.validate_glb(glb_path)
    assert info.vertices > 0
    assert info.faces > 0
    assert info.winding_consistent is True
