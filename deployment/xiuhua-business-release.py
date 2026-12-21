#!/usr/bin/python3
"""Deploy the isolated business test application and its knowledge base."""
import fcntl
import hashlib
import json
import stat
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
from pathlib import Path, PurePosixPath

BASE = Path("/srv/xiuhua/business-staging")
MAX_BYTES = 900 * 1024 * 1024
PORT = 18092
PROJECT = "xiuhua-business-staging"
REQUIRED = (
    "Xiuhua_Source_Clean/compose.yaml",
    "Xiuhua_Source_Clean/Dockerfile",
    "Xiuhua_Source_Clean/db/jspmh50w9.example.sql",
    "Xiuhua_PROJECT_KNOWLEDGE_BASE/PROJECT_STATUS.md",
)


def command(*args, stdout=None):
    return subprocess.run(args, check=True, stdout=stdout, timeout=900)


def compose(directory, *args, stdout=None):
    file = directory / "Xiuhua_Source_Clean/compose.yaml"
    return command("docker", "compose", "-p", PROJECT, "-f", str(file), *args, stdout=stdout)


def migration_hash(directory):
    digest = hashlib.sha256()
    files = sorted((directory / "Xiuhua_Source_Clean/db").rglob("*.sql"))
    for file in files:
        digest.update(str(file.relative_to(directory)).encode())
        digest.update(file.read_bytes().replace(b"\r\n", b"\n"))
    return digest.hexdigest()


def verified_v16(previous, stage):
    """Require a root-owned migration receipt, exact SQL changes and live schema."""
    receipt_path = BASE / "migration-receipts" / "v16.json"
    try:
        for path in (receipt_path.parent, receipt_path):
            info = path.lstat()
            if info.st_uid != 0 or info.st_mode & 0o022 or stat.S_ISLNK(info.st_mode):
                return False
        receipt = json.loads(receipt_path.read_text())
        if receipt["database"] != PROJECT:
            return False
        if receipt["previous_sql"] != migration_hash(previous) or receipt["new_sql"] != migration_hash(stage):
            return False
        migration = "Xiuhua_Source_Clean/db/migrations/V16_category_russian_name.sql"
        def sql_files(directory):
            return {
                path.relative_to(directory).as_posix(): hashlib.sha256(
                    path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()
                for path in (directory / "Xiuhua_Source_Clean/db").rglob("*.sql")
            }
        old_files, new_files = sql_files(previous), sql_files(stage)
        if migration in old_files or new_files.pop(migration) != receipt["migration_sha256"] or old_files != new_files:
            return False
        name = receipt["backup"]
        if not re.fullmatch(r"pre-v16-[A-Za-z0-9]+\.sql", name):
            return False
        backup = BASE / "backups" / name
        info = backup.lstat()
        if info.st_uid != 0 or info.st_mode & 0o077 or not stat.S_ISREG(info.st_mode):
            return False
        with backup.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != receipt["backup_sha256"]:
                return False
            stream.seek(max(0, info.st_size - 8192))
            if b"-- Dump completed" not in stream.read():
                return False
    except (OSError, KeyError, TypeError, ValueError):
        return False

    sql = ("SELECT COLUMN_TYPE,IS_NULLABLE FROM information_schema.COLUMNS "
           "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='xiaochileixing' AND COLUMN_NAME='russianname'")
    result = compose(previous, "exec", "-T", "database", "sh", "-c",
                     'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -u"$MYSQL_USER" -N "$MYSQL_DATABASE" -e "$1"',
                     "sh", sql, stdout=subprocess.PIPE)
    return result.stdout.strip() == b"varchar(200)\tYES"


def install():
    BASE.mkdir(parents=True, exist_ok=True, mode=0o700)
    releases = BASE / "releases"
    releases.mkdir(exist_ok=True, mode=0o700)
    stage = Path(tempfile.mkdtemp(prefix=".incoming-", dir=releases))
    try:
        incoming = stage / ".incoming.tar.gz"
        size = 0
        with incoming.open("wb") as stream:
            while True:
                block = sys.stdin.buffer.read(1024 * 1024)
                if not block:
                    break
                size += len(block)
                if size > MAX_BYTES:
                    raise ValueError("archive too large")
                stream.write(block)
        with tarfile.open(incoming, mode="r:gz") as archive:
            members = archive.getmembers()
            total = 0
            seen = set()
            for entry in members:
                name = entry.name.removeprefix("./")
                path = PurePosixPath(name)
                if path.is_absolute() or ".." in path.parts or not path.parts:
                    raise ValueError("invalid archive path")
                if path.parts[0] not in {"Xiuhua_Source_Clean", "Xiuhua_PROJECT_KNOWLEDGE_BASE", ".release-revision", "runtime-images.tar.gz"}:
                    raise ValueError("unexpected archive path: " + name)
                if not (entry.isfile() or entry.isdir()) or name in seen:
                    raise ValueError("invalid archive member: " + name)
                seen.add(name)
                total += entry.size
                if total > MAX_BYTES:
                    raise ValueError("expanded archive too large")
            archive.extractall(stage, members=members, filter="data")
        incoming.unlink()
        for name in REQUIRED:
            if not (stage / name).is_file():
                raise ValueError("missing " + name)
        revision = (stage / ".release-revision").read_text().strip()
        if not re.fullmatch(r"[a-f0-9]{40}", revision):
            raise ValueError("invalid revision")
        images = stage / "runtime-images.tar.gz"
        if not images.is_file():
            raise ValueError("missing runtime images")
        current_link = BASE / "current"
        previous = current_link.resolve(strict=True) if current_link.exists() else None
        destination = releases / revision
        if destination.exists():
            if previous == destination:
                print("already deployed", revision)
                return
            shutil.rmtree(destination)
        if previous and migration_hash(previous) != migration_hash(stage) and not verified_v16(previous, stage):
            raise ValueError("database migration inputs changed; reviewed migration is required")
        (BASE / "uploads").mkdir(exist_ok=True, mode=0o755)
        (BASE / "dishes").mkdir(exist_ok=True, mode=0o755)
        compose_file = stage / "Xiuhua_Source_Clean/compose.yaml"
        config = compose_file.read_text()
        replacements = {
            "127.0.0.1:18081:8080": f"127.0.0.1:{PORT}:8080",
            "./data/uploads:/usr/local/tomcat/webapps/jspmh50w9/upload": f"{BASE}/uploads:/usr/local/tomcat/webapps/jspmh50w9/upload",
            "./src/main/webapp/front/assets/dishes:/usr/local/tomcat/webapps/jspmh50w9/front/assets/dishes:ro": f"{BASE}/dishes:/usr/local/tomcat/webapps/jspmh50w9/front/assets/dishes:ro",
            "  web:\n    build:": f"  web:\n    image: xiuhua-business-staging-web:{revision}\n    build:",
        }
        for old, new in replacements.items():
            if config.count(old) != 1:
                raise ValueError("unexpected compose layout: " + old)
            config = config.replace(old, new)
        compose_file.write_text(config)
        stage.rename(destination)
        stage = None
        compose(destination, "config", "--quiet")
        command("docker", "load", "--input", str(destination / "runtime-images.tar.gz"))
        (destination / "runtime-images.tar.gz").unlink()
        command("docker", "image", "inspect", "mysql:5.7", stdout=subprocess.DEVNULL)
        command("docker", "image", "inspect", "xiuhua-business-staging-web:" + revision, stdout=subprocess.DEVNULL)
        if previous:
            backups = BASE / "backups"
            backups.mkdir(exist_ok=True, mode=0o700)
            with tempfile.NamedTemporaryFile(dir=backups, prefix="mysql-", suffix=".sql", delete=False) as dump:
                os.chmod(dump.name, 0o600)
                compose(previous, "exec", "-T", "database", "sh", "-c",
                        'MYSQL_PWD="$MYSQL_PASSWORD" exec mysqldump -u"$MYSQL_USER" --single-transaction --no-tablespaces "$MYSQL_DATABASE"',
                        stdout=dump)
                dump.flush()
                dump.seek(max(0, dump.tell() - 8192))
                if b"Dump completed" not in dump.read():
                    raise ValueError("database backup did not complete")
        try:
            compose(destination, "up", "-d", "--no-build", "--pull", "never")
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            for attempt in range(36):
                try:
                    with opener.open(f"http://127.0.0.1:{PORT}/jspmh50w9/xiaochixinxi/list?page=1&limit=1", timeout=5) as response:
                        if response.status == 200 and b'"code":0' in response.read():
                            break
                except Exception:
                    pass
                time.sleep(5)
            else:
                raise RuntimeError("application health check failed")
        except Exception:
            if previous:
                compose(previous, "up", "-d", "--no-build")
            else:
                compose(destination, "stop", "web")
            raise
        temp_link = BASE / (".current-" + revision)
        temp_link.symlink_to(destination, target_is_directory=True)
        os.replace(temp_link, current_link)
        print("deployed", revision, "to loopback port", PORT)
    finally:
        if stage and stage.exists():
            shutil.rmtree(stage)


if __name__ == "__main__":
    try:
        with open("/run/lock/xiuhua-business-staging.lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            install()
    except Exception as error:
        print("business staging deployment failed:", error, file=sys.stderr)
        sys.exit(1)

