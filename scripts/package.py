"""Make an Amplify manual hosting ZIP from the exported Next.js site."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
site = root / "out"
target = root / "build" / "hosting.zip"
target.parent.mkdir(exist_ok=True)
for name in ("index.html","source.json","sw.js","shelters.json"):
    if not (site/name).is_file():
        raise SystemExit("Run npm run build first")
if json.loads((site/"source.json").read_text()) != json.loads((root/"public"/"source.json").read_text()):
    raise SystemExit("Rebuild to include the new API endpoint")
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for item in sorted(site.rglob("*")):
        if item.is_file() and not item.is_symlink():
            archive.write(item, item.relative_to(site))
with ZipFile(target) as archive:
    assert archive.testzip() is None and "index.html" in archive.namelist()
    print(target.name, len(archive.namelist()), "files", target.stat().st_size, "bytes")
