"""Normalize ZIP metadata and verify every packaged web asset against the milestone source."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

work = Path(sys.argv[1])
names = set(json.loads(Path("recovery-manifest.json").read_text())["assets"])
names.update({"sync.js", "account.js", "sw.js", "vendor/supabase-2.108.2.js", "vendor/supabase-LICENSE.txt"})
expected = {name: hashlib.sha256(Path(name).read_bytes()).hexdigest() for name in names}
with zipfile.ZipFile(work / "base.apk") as base, zipfile.ZipFile(work / "normalized.apk", "w") as out:
    actual = {
        name[len("assets/"):]: hashlib.sha256(base.read(name)).hexdigest()
        for name in base.namelist() if name.startswith("assets/")
    }
    if actual != expected:
        sys.exit("Packaged assets differ from the milestone source")
    for item in sorted(base.infolist(), key=lambda entry: entry.filename):
        out.writestr(zipfile.ZipInfo(item.filename), base.read(item), compress_type=item.compress_type)
    out.writestr(zipfile.ZipInfo("classes.dex"), (work / "dex/classes.dex").read_bytes())
