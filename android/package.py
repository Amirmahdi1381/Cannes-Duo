"""Normalize ZIP metadata and verify every packaged web asset against the recovery."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

work = Path(sys.argv[1])
expected = json.loads(Path("recovery-manifest.json").read_text())["assets"]
with zipfile.ZipFile(work / "base.apk") as base, zipfile.ZipFile(work / "normalized.apk", "w") as out:
    actual = {
        name[len("assets/"):]: hashlib.sha256(base.read(name)).hexdigest()
        for name in base.namelist() if name.startswith("assets/")
    }
    if actual != expected:
        sys.exit("Packaged assets differ from recovery-manifest.json")
    for item in sorted(base.infolist(), key=lambda entry: entry.filename):
        out.writestr(zipfile.ZipInfo(item.filename), base.read(item), compress_type=item.compress_type)
    out.writestr(zipfile.ZipInfo("classes.dex"), (work / "dex/classes.dex").read_bytes())
