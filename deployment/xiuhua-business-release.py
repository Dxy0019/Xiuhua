#!/usr/bin/python3
"""Deploy the isolated business test application and its knowledge base."""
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
    "Xiuhua_Source_Clean/db/migrations/V21_domain_schema.sql",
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
        digest.update(file.relative_to(directory).as_posix().encode())
        digest.update(file.read_bytes().replace(b"\r\n", b"\n"))
    return digest.hexdigest()


APP = "Xiuhua_Source_Clean"
SCHEMA = "xiuhua"
VOLUME = PROJECT + "_mysql_data"
HEALTH_URL = f"http://127.0.0.1:{PORT}/xiuhua/menu/list?page=1&limit=1"
V21 = "V21_domain_schema.sql"
REVIEWABLE = {
    "V16_category_russian_name.sql", "V17_identity.sql", "V18_amounts.sql",
    "V19_orders.sql", "V20_commerce.sql", V21,
}


def schema(directory):
    config = (directory / APP / "compose.yaml").read_text()
    names = re.findall(r'^\s*MYSQL_DATABASE:\s*["\']?(\w+)["\']?\s*$', config, re.M)
    if len(names) != 1 or names[0] not in ("jspmh50w9", SCHEMA):
        raise ValueError("unrecognized database configuration")
    return names[0]


def sql_files(directory):
    return {p.relative_to(directory / APP / "db").as_posix():
            hashlib.sha256(p.read_bytes().replace(b"\r\n", b"\n")).hexdigest()
            for p in (directory / APP / "db").rglob("*.sql")}


def trusted_file(path, private=False):
    """Only trusted host files, never files from the incoming archive."""
    for entry, kind in ((path.parent, stat.S_ISDIR), (path, stat.S_ISREG)):
        info = entry.lstat()
        if info.st_uid != 0 or info.st_mode & (0o077 if private and entry == path else 0o022) or not kind(info.st_mode):
            raise ValueError("untrusted migration evidence")


def verify_backup(stream, source):
    stream.seek(0)
    header = stream.read(8192)
    if b"CREATE TABLE " not in header:
        raise ValueError("missing table definitions in backup")
    if not re.search(rb"^-- Host: [^\r\n]*\bDatabase: " + source.encode() + rb"\s*$", header, re.M):
        raise ValueError("wrong database in backup")
    stream.seek(max(0, stream.seek(0, os.SEEK_END) - 8192))
    if not re.search(rb"^-- Dump completed on [^\r\n]+\s*\Z", stream.read(), re.M):
        raise ValueError("database backup did not complete")


def verify_upgrade(previous, stage, revision):
    """Verify an externally completed migration. Never execute migration SQL.

    The administrator supplies migration-receipts/v21.json, bound to these
    two revisions, the exact SQL trees, each changed file and a pre-V21 dump.
    The digest map uses paths relative to Xiuhua_Source_Clean/db with LF endings.
    """
    source = schema(previous)
    old, new = sql_files(previous), sql_files(stage)
    changed = {path: digest for path, digest in new.items() if old.get(path) != digest}
    allowed = {"migrations/" + name for name in REVIEWABLE}
    # V19's reviewed reconciliation fix is the only allowed edit to an existing migration.
    if (source != "jspmh50w9" or "migrations/" + V21 in old or "migrations/" + V21 not in changed
            or old.keys() - new.keys() or changed.keys() - allowed
            or (old.keys() & changed.keys()) - {"migrations/V19_orders.sql"}):
        raise ValueError("unreviewed SQL transition")
    path = BASE / "migration-receipts" / "v21.json"
    trusted_file(path)
    receipt = json.loads(path.read_text())
    expected = {
        "database": PROJECT, "source_schema": source, "target_schema": SCHEMA,
        "previous_revision": previous.name, "new_revision": revision,
        "previous_sql": migration_hash(previous), "new_sql": migration_hash(stage),
        "migration_sha256": changed,
    }
    if (receipt.get("approved") is not True or receipt.get("migration_verified") is not True
            or any(receipt.get(k) != v for k, v in expected.items())):
        raise ValueError("missing or mismatched V21 approval")
    name = receipt.get("backup", "")
    if not re.fullmatch(r"pre-v21-[A-Za-z0-9]+\.sql", name):
        raise ValueError("invalid backup filename")
    backup = BASE / "backups" / name
    trusted_file(backup, private=True)
    with backup.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != receipt.get("backup_sha256"):
            raise ValueError("backup digest mismatch")
        verify_backup(stream, source)


def verify_live_schema(directory):
    # Execute through the database service, explicitly targeting the already
    # migrated copy even when the previous container still uses the old default.
    sql = """SELECT DATABASE();
SELECT MAX(version_no) FROM xiuhua_schema_history;
SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'
 AND table_name IN ('customers','dishes','dish_categories','restaurants','favorites','reservations',
                    'xiuhua_orders','xiuhua_stock','xiuhua_financial_events','cart');
SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()
 AND table_name IN ('yonghu','xiaochixinxi','xiaochileixing','mendianxinxi','storeup','yuyuexinxi');
SELECT COLUMN_TYPE,IS_NULLABLE FROM information_schema.columns
 WHERE table_schema=DATABASE() AND table_name='dish_categories' AND column_name='russianname';
SELECT GROUP_CONCAT(column_name ORDER BY seq_in_index) FROM information_schema.statistics
 WHERE table_schema=DATABASE() AND table_name='cart' AND index_name='ix_cart_customer_dish' AND non_unique=0;"""
    result = compose(directory, "exec", "-T", "database", "sh", "-c",
                     'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -u"$MYSQL_USER" -NB xiuhua -e "$1"',
                     "sh", sql, stdout=subprocess.PIPE)
    if result.stdout.splitlines() != [b"xiuhua", b"21", b"10", b"0", b"varchar(200)\tYES", b"userid,tablename,goodid"]:
        raise ValueError("live V21 schema verification failed")


def verify_state(previous, stage, revision):
    if schema(stage) != SCHEMA or "migrations/" + V21 not in sql_files(stage):
        raise ValueError("release needs the xiuhua V21 schema")
    volumes = command("docker", "volume", "ls", "--format", "{{.Name}}", stdout=subprocess.PIPE)
    exists = VOLUME.encode() in volumes.stdout.splitlines()
    if exists != bool(previous):
        raise ValueError("database volume and current release disagree; operator review required")
    if not previous:
        return
    if previous.parent != BASE / "releases" or not re.fullmatch(r"[a-f0-9]{40}", previous.name):
        raise ValueError("unknown previous release")
    if migration_hash(previous) != migration_hash(stage) or schema(previous) != SCHEMA:
        if revision == previous.name:
            raise ValueError("SQL changed without a new revision")
        verify_upgrade(previous, stage, revision)
    container = compose(previous, "ps", "-q", "database", stdout=subprocess.PIPE).stdout.decode().strip()
    if not re.fullmatch(r"[a-f0-9]{64}", container):
        raise ValueError("no running database for verification")
    mounts = json.loads(command("docker", "inspect", "--format", "{{json .Mounts}}", container,
                                stdout=subprocess.PIPE).stdout)
    if not any(m["Destination"] == "/var/lib/mysql" and m["Type"] == "volume" and m["Name"] == VOLUME
               for m in mounts):
        raise ValueError("database volume mismatch")
    verify_live_schema(previous)


def staging_config(config, revision):
    webapp = "/usr/local/tomcat/webapps/xiuhua"
    replacements = {
        "127.0.0.1:18081:8080": f"127.0.0.1:{PORT}:8080",
        f"./data/uploads:{webapp}/upload": f"{BASE}/uploads:{webapp}/upload",
        f"./src/main/webapp/front/assets/dishes:{webapp}/front/assets/dishes:ro":
            f"{BASE}/dishes:{webapp}/front/assets/dishes:ro",
        "  web:\n    build:": f"  web:\n    image: xiuhua-business-staging-web:{revision}\n    build:",
        '      XIUHUA_OTP_TEST_ONLY: "true"': (
            '      XIUHUA_ENV: "staging"\n      XIUHUA_OTP_TEST_ONLY: "false"\n'
            '      XIUHUA_YOOKASSA_TEST_ONLY: "false"\n      XIUHUA_TRIAL_POINTS: "false"'),
    }
    for old, new in replacements.items():
        if config.count(old) != 1:
            raise ValueError("unexpected compose layout")
        config = config.replace(old, new)
    return config


def verify_config(directory, revision):
    config = json.loads(compose(directory, "config", "--format", "json", stdout=subprocess.PIPE).stdout)
    db, web = config["services"]["database"], config["services"]["web"]
    switches = {k: v for k, v in web["environment"].items() if k.startswith("XIUHUA_")}
    if switches != {"XIUHUA_ENV": "staging", "XIUHUA_OTP_TEST_ONLY": "false",
                    "XIUHUA_YOOKASSA_TEST_ONLY": "false", "XIUHUA_TRIAL_POINTS": "false",
                    "XIUHUA_MEDIA_DIR": "/var/lib/xiuhua-media"}:
        raise ValueError("unexpected staging switches")
    if (db["environment"]["MYSQL_DATABASE"] != SCHEMA or db.get("ports")
            or config["volumes"]["mysql_data"]["name"] != VOLUME
            or not any(m.get("target") == "/var/lib/mysql" and m.get("source") == "mysql_data"
                       and m.get("type") == "volume" for m in db["volumes"])):
        raise ValueError("unexpected database configuration")
    migration = directory / APP / "db" / "migrations" / V21
    if not any(m["target"] == "/docker-entrypoint-initdb.d/10-" + V21
               and m["type"] == "bind" and m["source"] == str(migration) and m.get("read_only")
               for m in db["volumes"]):
        raise ValueError("missing V21 initialization mount")
    mounts = {m["target"]: m for m in web["volumes"]}
    root = "/usr/local/tomcat/webapps/xiuhua"
    for host, target in (("uploads", "/upload"), ("dishes", "/front/assets/dishes")):
        mount = mounts[root + target]
        if (mount["type"] != "bind" or mount["source"] != str(BASE / host)
                or bool(mount.get("read_only")) != (host == "dishes")):
            raise ValueError("unexpected web mount")
    if (set(config["services"]) != {"database", "web"} or db["image"] != "mysql:5.7"
            or web["image"] != PROJECT + "-web:" + revision
            or mounts["/var/lib/xiuhua-media"]["source"] != "xiuhua_media"
            or config["volumes"]["xiuhua_media"]["name"] != PROJECT + "_xiuhua_media"):
        raise ValueError("unexpected staging services")
    ports = web["ports"]
    if len(ports) != 1 or ports[0]["host_ip"] != "127.0.0.1" or int(ports[0]["published"]) != PORT or ports[0]["target"] != 8080:
        raise ValueError("unexpected staging listener")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def healthy(response):
    if response.status != 200 or response.geturl() != HEALTH_URL:
        return False
    payload = json.load(response)
    rows = (payload.get("data") or {}).get("list")
    return type(payload.get("code")) is int and payload["code"] == 0 and isinstance(rows, list) and bool(rows)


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
        previous = current_link.resolve(strict=True) if current_link.is_symlink() or current_link.exists() else None
        destination = releases / revision
        verify_state(previous, stage, revision)
        compose_file = stage / APP / "compose.yaml"
        compose_file.write_text(staging_config(compose_file.read_text(), revision))
        verify_config(stage, revision)
        if destination.exists():
            if previous == destination:
                print("already deployed", revision)
                return
            shutil.rmtree(destination)
        (BASE / "uploads").mkdir(exist_ok=True, mode=0o755)
        (BASE / "dishes").mkdir(exist_ok=True, mode=0o755)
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
                        'MYSQL_PWD="$MYSQL_PASSWORD" exec mysqldump -u"$MYSQL_USER" --single-transaction --no-tablespaces xiuhua',
                        stdout=dump)
                dump.flush()
                verify_backup(dump, SCHEMA)
        try:
            compose(destination, "up", "-d", "--no-build", "--pull", "never")
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
            for attempt in range(36):
                try:
                    with opener.open(HEALTH_URL, timeout=5) as response:
                        if healthy(response):
                            break
                except Exception:
                    pass
                time.sleep(5)
            else:
                raise RuntimeError("application health check failed")
            verify_live_schema(destination)
        except Exception:
            if previous:
                compose(previous, "up", "-d", "--no-build", "--pull", "never")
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
    import fcntl
    try:
        with open("/run/lock/xiuhua-business-staging.lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            install()
    except Exception as error:
        print("business staging deployment failed:", error, file=sys.stderr)
        sys.exit(1)
