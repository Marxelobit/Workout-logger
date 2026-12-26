"""Prepares the app for uploading: lists its files and stamps a version in sw.js.

Usage: python3 tools/release.py
Phones only download an update when sw.js changes, so run this after every edit.
"""
import hashlib
import json
import re
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "app"
WORKER = APP / "sw.js"


def main() -> None:
    files = sorted(p for p in APP.rglob("*") if p.is_file() and p != WORKER and not p.name.startswith("."))
    source = WORKER.read_text(encoding="utf-8")
    source = re.sub(r"^const VERSION = .*$", "const VERSION = '';", source, count=1, flags=re.M)
    names = ["./"] + [p.relative_to(APP).as_posix() for p in files if p.name != "index.html"]
    source = re.sub(r"^const FILES = .*$", lambda _: f"const FILES = {json.dumps(names)};", source, count=1, flags=re.M)

    digest = hashlib.sha256(source.encode())
    for path in files:
        digest.update(path.relative_to(APP).as_posix().encode())
        digest.update(path.read_bytes())
    version = digest.hexdigest()[:12]

    source = source.replace("const VERSION = '';", f"const VERSION = '{version}';", 1)
    WORKER.write_text(source, encoding="utf-8")
    print(f"Version {version}, {len(names)} files")


if __name__ == "__main__":
    main()
