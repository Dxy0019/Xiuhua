"""Offline release checks. No Docker, network, deployment or customer data."""
import hashlib
import importlib.util
import io
import json
import stat
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

SCRIPT = Path(__file__).with_name("xiuhua-business-release.py")
spec = importlib.util.spec_from_file_location("business_release", SCRIPT)
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

OLD = "a" * 40
NEW = "b" * 40
MIGRATION = "migrations/V21_domain_schema.sql"
RESULT = b"xiuhua\n21\n10\n0\nvarchar(200)\tYES\nuserid,tablename,goodid\n"
DUMP = (b"-- Host: localhost    Database: jspmh50w9\n"
        b"CREATE TABLE sample (id INT);\n-- Dump completed on 2026-12-27 12:00:00\n")


class ReleaseChecks(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(release.subprocess, "run", side_effect=AssertionError("offline only")))
        self.enterContext(patch.object(release.urllib.request, "build_opener", side_effect=AssertionError("offline only")))
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.base = Path(tmp)
        self.enterContext(patch.object(release, "BASE", self.base))
        self.old = self.base / "releases" / OLD
        self.stage = self.base / "incoming"
        for root, name in ((self.old, "jspmh50w9"), (self.stage, "xiuhua")):
            app = root / release.APP
            (app / "db/migrations").mkdir(parents=True)
            (app / "compose.yaml").write_text("MYSQL_DATABASE: " + name + "\n")
            (app / "db/jspmh50w9.example.sql").write_bytes(b"SELECT 1;\n")
        (self.stage / release.APP / "db" / MIGRATION).write_bytes(b"SELECT 21;\r\n")
        self.evidence = self.base / "migration-receipts/v21.json"
        self.evidence.parent.mkdir()
        self.backup = self.base / "backups/pre-v21-abc.sql"
        self.backup.parent.mkdir()
        self.backup.write_bytes(DUMP)
        self.receipt = {
            "approved": True, "migration_verified": True,
            "database": release.PROJECT, "source_schema": "jspmh50w9", "target_schema": "xiuhua",
            "previous_revision": OLD, "new_revision": NEW,
            "previous_sql": release.migration_hash(self.old), "new_sql": release.migration_hash(self.stage),
            "migration_sha256": {MIGRATION: hashlib.sha256(b"SELECT 21;\n").hexdigest()},
            "backup": self.backup.name, "backup_sha256": hashlib.sha256(DUMP).hexdigest(),
        }
        self.evidence.write_text(json.dumps(self.receipt))
        self.mount = {"Destination": "/var/lib/mysql", "Type": "volume", "Name": release.VOLUME}
        self.volumes = (release.VOLUME + "\n").encode()
        self.live = RESULT
        self.enterContext(patch.object(release, "command", side_effect=self.docker))

    def docker(self, *args, stdout=None):
        self.assertEqual(args[0], "docker")
        if args[1:3] == ("volume", "ls"):
            return Mock(stdout=self.volumes)
        if args[1] == "inspect":
            return Mock(stdout=json.dumps([self.mount]).encode())
        if args[1] == "compose":
            if args[6:] == ("ps", "-q", "database"):
                return Mock(stdout=b"f" * 64)
            if args[6:9] == ("exec", "-T", "database"):
                self.assertIn("mysql ", args[-3])
                self.assertIn("xiuhua", args[-3])
                for statement in args[-1].strip(";").split(";"):
                    self.assertTrue(statement.strip().startswith("SELECT "))
                return Mock(stdout=self.live)
        self.fail("unexpected command during read-only verification")

    def test_new_database_requires_no_prior_volume(self):
        with self.assertRaises(ValueError):
            release.verify_state(None, self.stage, NEW)
        self.volumes = b"other_project_mysql_data\n"
        release.verify_state(None, self.stage, NEW)
        with self.assertRaises(ValueError):
            release.verify_state(self.old, self.stage, NEW)
        (self.stage / release.APP / "db" / MIGRATION).unlink()
        with self.assertRaises(ValueError):
            release.verify_state(None, self.stage, NEW)

    def test_app_only_change_still_checks_schema(self):
        self.evidence.unlink()
        (self.old / release.APP / "compose.yaml").write_text("MYSQL_DATABASE: xiuhua\n")
        (self.old / release.APP / "db" / MIGRATION).write_bytes(b"SELECT 21;\n")
        release.verify_state(self.old, self.stage, NEW)
        self.live = RESULT.replace(b"21", b"20")
        with self.assertRaises(ValueError):
            release.verify_state(self.old, self.stage, NEW)

    @patch.object(release, "trusted_file")
    def test_verified_upgrade_requires_matching_volume_and_live_schema(self, trust):
        release.verify_state(self.old, self.stage, NEW)
        trust.assert_any_call(self.evidence)
        trust.assert_any_call(self.backup, private=True)
        for marker in (b"xiuhua", b"21", b"10", b"varchar(200)", b"userid,tablename,goodid"):
            self.live = RESULT.replace(marker, b"wrong")
            with self.assertRaises(ValueError):
                release.verify_state(self.old, self.stage, NEW)
        self.live = RESULT
        self.mount["Name"] = "different-volume"
        with self.assertRaises(ValueError):
            release.verify_state(self.old, self.stage, NEW)

    @patch.object(release, "trusted_file")
    def test_incomplete_or_wrong_receipt(self, trust):
        for key in self.receipt:
            with self.subTest(key=key):
                self.evidence.write_text(json.dumps({**self.receipt, key: "wrong"}))
                with self.assertRaises(ValueError):
                    release.verify_state(self.old, self.stage, NEW)
        self.evidence.unlink()
        with self.assertRaises(FileNotFoundError):
            release.verify_state(self.old, self.stage, NEW)

    @patch.object(release, "trusted_file")
    def test_backup_cannot_be_substituted(self, trust):
        self.backup.write_bytes(DUMP + b"\n")
        with self.assertRaisesRegex(ValueError, "digest"):
            release.verify_state(self.old, self.stage, NEW)
        self.backup.unlink()
        with self.assertRaises(FileNotFoundError):
            release.verify_state(self.old, self.stage, NEW)
        release.verify_backup(io.BytesIO(DUMP), "jspmh50w9")
        for bad in (DUMP.replace(b"jspmh50w9", b"xiuhua"), DUMP.split(b"-- Dump")[0],
                    DUMP.replace(b"CREATE TABLE", b""), DUMP + b"extra data"):
            with self.assertRaises(ValueError):
                release.verify_backup(io.BytesIO(bad), "jspmh50w9")

    @patch.object(release, "trusted_file")
    def test_arbitrary_sql_change_rejected_even_with_matching_digests(self, trust):
        (self.stage / release.APP / "db/other.sql").write_bytes(b"SELECT 3;")
        self.receipt.update(new_sql=release.migration_hash(self.stage))
        self.receipt["migration_sha256"]["other.sql"] = hashlib.sha256(b"SELECT 3;").hexdigest()
        self.evidence.write_text(json.dumps(self.receipt))
        with self.assertRaisesRegex(ValueError, "unreviewed"):
            release.verify_state(self.old, self.stage, NEW)

    @patch.object(release, "trusted_file")
    def test_v19_reconciliation_needs_explicit_review(self, trust):
        path = "migrations/V19_orders.sql"
        (self.old / release.APP / "db" / path).write_bytes(b"SELECT 19;")
        (self.stage / release.APP / "db" / path).write_bytes(b"SELECT 190;")
        self.receipt.update(previous_sql=release.migration_hash(self.old), new_sql=release.migration_hash(self.stage))
        self.evidence.write_text(json.dumps(self.receipt))
        with self.assertRaisesRegex(ValueError, "approval"):
            release.verify_state(self.old, self.stage, NEW)
        self.receipt["migration_sha256"][path] = hashlib.sha256(b"SELECT 190;").hexdigest()
        self.evidence.write_text(json.dumps(self.receipt))
        release.verify_state(self.old, self.stage, NEW)

    @patch.object(release, "compose")
    def test_rendered_compose_config(self, compose):
        webroot = "/usr/local/tomcat/webapps/xiuhua"
        db = {"image": "mysql:5.7", "environment": {"MYSQL_DATABASE": "xiuhua"}, "volumes": [
            {"type": "volume", "source": "mysql_data", "target": "/var/lib/mysql"},
            {"type": "bind", "source": str(self.stage / release.APP / "db" / MIGRATION),
             "target": "/docker-entrypoint-initdb.d/10-" + release.V21, "read_only": True}]}
        web = {
            "image": release.PROJECT + "-web:" + NEW,
            "environment": {"XIUHUA_ENV": "staging", "XIUHUA_OTP_TEST_ONLY": "false",
                            "XIUHUA_YOOKASSA_TEST_ONLY": "false", "XIUHUA_TRIAL_POINTS": "false",
                            "XIUHUA_MEDIA_DIR": "/var/lib/xiuhua-media"},
            "ports": [{"host_ip": "127.0.0.1", "published": "18092", "target": 8080}],
            "volumes": [{"source": "xiuhua_media", "target": "/var/lib/xiuhua-media", "type": "volume"},
                        {"source": str(self.base / "uploads"), "target": webroot + "/upload", "type": "bind"},
                        {"source": str(self.base / "dishes"), "target": webroot + "/front/assets/dishes",
                         "type": "bind", "read_only": True}],
        }
        cfg = {"services": {"database": db, "web": web},
               "volumes": {"mysql_data": {"name": release.VOLUME},
                           "xiuhua_media": {"name": release.PROJECT + "_xiuhua_media"}}}
        compose.return_value.stdout = json.dumps(cfg)
        release.verify_config(self.stage, NEW)
        for obj, key, wrong in ((db["environment"], "MYSQL_DATABASE", "jspmh50w9"),
                                (web["environment"], "XIUHUA_ENV", "qa"),
                                (web["environment"], "XIUHUA_OTP_TEST_ONLY", "true"),
                                (web["environment"], "XIUHUA_TRIAL_POINTS", "true"),
                                (web["environment"], "XIUHUA_YOOKASSA_TEST_ONLY", "true"),
                                (web["ports"][0], "host_ip", "0.0.0.0"),
                                (web["volumes"][2], "read_only", False),
                                (db["volumes"][1], "read_only", False),
                                (cfg["volumes"]["mysql_data"], "name", "other")):
            with patch.dict(obj, {key: wrong}), self.assertRaises(ValueError):
                compose.return_value.stdout = json.dumps(cfg)
                release.verify_config(self.stage, NEW)

    def test_owner_modes_and_symlinks(self):
        path = Mock()
        parent_info = path.parent.lstat.return_value
        file_info = path.lstat.return_value
        parent_info.st_uid, parent_info.st_mode = 0, stat.S_IFDIR | 0o700
        file_info.st_uid, file_info.st_mode = 0, stat.S_IFREG | 0o600
        release.trusted_file(path, private=True)
        for obj, key, wrong in ((parent_info, "st_uid", 42), (parent_info, "st_mode", stat.S_IFDIR | 0o777),
                                (file_info, "st_uid", 42), (file_info, "st_mode", stat.S_IFLNK | 0o600),
                                (file_info, "st_mode", stat.S_IFREG | 0o640)):
            with patch.object(obj, key, wrong), self.assertRaises(ValueError):
                release.trusted_file(path, private=True)

    def test_health_is_real_menu_response(self):
        self.assertEqual(release.HEALTH_URL, "http://127.0.0.1:18092/xiuhua/menu/list?page=1&limit=1")
        response = Mock(status=200)
        response.geturl.return_value = release.HEALTH_URL
        for code, rows, expected in ((0, [{"id": 1}], True), (1, [1], False), (0, [], False), (0, None, False)):
            response.read.return_value = json.dumps({"code": code, "data": {"list": rows}})
            self.assertEqual(release.healthy(response), expected)
        response.geturl.return_value = "http://127.0.0.1:18092/login"
        self.assertFalse(release.healthy(response))

    def test_compose_template(self):
        app = "/usr/local/tomcat/webapps/xiuhua"
        config = ("  web:\n    build:\n      XIUHUA_OTP_TEST_ONLY: \"true\"\n127.0.0.1:18081:8080\n"
                  f"./data/uploads:{app}/upload\n./src/main/webapp/front/assets/dishes:{app}/front/assets/dishes:ro")
        text = release.staging_config(config, NEW)
        for flag in ("OTP_TEST_ONLY", "TRIAL_POINTS", "YOOKASSA_TEST_ONLY"):
            self.assertIn(f'XIUHUA_{flag}: "false"', text)
        self.assertIn("127.0.0.1:18092:8080", text)
        self.assertIn("xiuhua-business-staging-web:" + NEW, text)
        self.assertIn(f"{self.base}/uploads:{app}/upload", text)
        self.assertIn(f"{self.base}/dishes:{app}/front/assets/dishes:ro", text)
        for wrong in (config.replace("/xiuhua/", "/jspmh50w9/"), config + config):
            with self.assertRaises(ValueError):
                release.staging_config(wrong, NEW)


if __name__ == "__main__":
    unittest.main()
