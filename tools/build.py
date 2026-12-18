import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
manifest = root / "module.json"
version = json.loads(manifest.read_bytes())["version"]
destination = root / "release" / f"arkhron-map-pins-v{version}.zip"
destination.parent.mkdir(exist_ok=True)
files = [manifest, root / "README.md", root / "CHANGELOG.md"]
for folder in ("scripts", "styles", "templates"):
    files.extend(path for path in (root / folder).rglob("*") if path.is_file())
with ZipFile(destination, "w", ZIP_DEFLATED) as archive:
    for path in sorted(files):
        archive.write(path, path.relative_to(root).as_posix())
with ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert archive.read("module.json") == manifest.read_bytes()
print(destination)
