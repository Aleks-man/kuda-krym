import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync, mkdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import test from "node:test";
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";

for (const fail of [false, true]) {
  test(fail ? "failed pg_dump leaves no incomplete backup and retains older copies" : "creates a private, valid compressed PostgreSQL dump", () => {
    const directory = mkdtempSync(join(tmpdir(), "kuda-backup-")).replaceAll("\\", "/");
    const backups = join(directory, "backups");
    mkdirSync(backups);
    const older = "kuda-krym-existing.sql.gz";
    writeFileSync(join(backups, older), "previous backup");
    const mock = join(directory, "mock.sh");
    writeFileSync(mock, 'flock() { return 0; }\ndocker() { printf "SQL dump"; ' + (fail ? "return 1" : "return 0") + '; }\n');
    try {
      const result = spawnSync(bash, [resolve("infra/vps/backup-postgres.sh").replaceAll("\\", "/")], { encoding: "utf8", env: { ...process.env, BASH_ENV: mock, KUDA_KRYM_PROJECT_DIR: directory } });
      assert.equal(readFileSync(join(backups, older), "utf8"), "previous backup");
      const files = readdirSync(backups).filter(file => file !== older);
      if (fail) { assert.notEqual(result.status, 0); assert.deepEqual(files, []); }
      else { assert.equal(result.status, 0, result.stderr); assert.equal(files.length, 1); if (process.platform !== "win32") assert.equal(statSync(join(backups, files[0])).mode & 0o777, 0o600); assert.equal(gunzipSync(readFileSync(join(backups, files[0]))).toString(), "SQL dump"); }
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
}
