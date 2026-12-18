#!/usr/bin/python3
"""Install one validated static-site release while preserving uploaded media."""
import io
import fcntl
import os
import re
import shutil
import sys
import tarfile
import tempfile
from pathlib import Path, PurePosixPath

SITE = Path("/var/www/xiuhuarestaurant")
BACKUPS = Path("/srv/xiuhua/backups/automated-releases")
LIMIT = 48 * 1024 * 1024
ALLOWED_ROOT = {"index.html", ".release-revision"}
ALLOWED_ASSETS = {"site.css", "site-v4.css", "site-v4.js", "showcase.css", "showcase.js", "favicon.png"}


def allowed(name):
    p = PurePosixPath(name)
    if p.is_absolute() or ".." in p.parts or not p.parts:
        return False
    if len(p.parts) == 1:
        return name in ALLOWED_ROOT
    if p.parts[0] == "legal" and len(p.parts) == 2:
        return p.name in {"index.html", "company.html", "legal.css"}
    if p.parts[0] == "assets" and len(p.parts) == 2:
        return p.name in ALLOWED_ASSETS
    return len(p.parts) == 3 and p.parts[:2] == ("assets", "site-images") and bool(re.fullmatch(r"[a-zA-Z0-9._-]+", p.name))


def install():
    if not SITE.is_dir() or SITE.is_symlink():
        raise ValueError("site directory missing or symlinked")
    data = sys.stdin.buffer.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError("package too large")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        files = {}
        total = 0
        for member in archive.getmembers():
            name = member.name.removeprefix("./")
            if member.isdir() and name in {"", ".", "assets", "assets/site-images", "legal"}:
                continue
            if not member.isfile() or not allowed(name) or name in files:
                raise ValueError("invalid archive entry: " + name)
            total += member.size
            if total > LIMIT:
                raise ValueError("expanded package too large")
            files[name] = archive.extractfile(member).read()
    revision = files.get(".release-revision", b"").decode("ascii").strip()
    if not re.fullmatch(r"[0-9a-f]{40}", revision) or "index.html" not in files:
        raise ValueError("missing release revision or index")
    for required in ("legal/index.html", "legal/company.html", "legal/legal.css"):
        if required not in files:
            raise ValueError("missing " + required)
    for reference in set(re.findall(rb"assets/xh-webp/([a-f0-9]+\.webp)", files["index.html"])):
        if not (SITE / "assets/xh-webp" / reference.decode("ascii")).is_file():
            raise ValueError("required optimized image missing: " + reference.decode("ascii"))
    BACKUPS.mkdir(mode=0o700, parents=True, exist_ok=True)
    backup = Path(tempfile.mkdtemp(prefix=revision[:12] + "-", dir=str(BACKUPS)))
    changed = []
    try:
        # Publish the entry page last, after all its referenced assets.
        for name in sorted(files, key=lambda x: (x == "index.html", x)):
            destination = SITE / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            if destination.is_symlink() or any(parent.is_symlink() for parent in destination.parents if parent != SITE.parent):
                raise ValueError("symlink in destination: " + name)
            old = backup / name
            if destination.exists():
                old.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(destination, old)
            changed.append((destination, old))
            fd, temp = tempfile.mkstemp(prefix=".xiuhua-", dir=str(destination.parent))
            try:
                with os.fdopen(fd, "wb") as stream:
                    stream.write(files[name])
                    stream.flush()
                    os.fsync(stream.fileno())
                os.chmod(temp, 0o644)
                os.replace(temp, destination)
            finally:
                if os.path.exists(temp):
                    os.unlink(temp)
    except Exception:
        for destination, old in reversed(changed):
            if old.exists():
                shutil.copy2(old, destination)
            elif destination.exists():
                destination.unlink()
        raise
    print("deployed", revision, "backup", backup)


if __name__ == "__main__":
    try:
        with open("/run/lock/xiuhua-showcase-release.lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            install()
    except Exception as error:
        print("release failed:", error, file=sys.stderr)
        sys.exit(1)

