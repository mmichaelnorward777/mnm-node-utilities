import getUtilities from '../index.js';
import TestRunner from './test-runner.js';
import * as path from 'path';
import * as fs from 'fs';

const runner = new TestRunner();
const dirname = import.meta.dirname;

// Tests run against THIS repository (the harness guarantees a git checkout).
// The repo root is granted READ-ONLY ("r") — the read-only git path must never
// need write permission.
const REPO_ROOT = path.join(dirname, "..").replace(/\\/g, "/");

const utils = getUtilities({
    userAllowedPaths: [
        { path: REPO_ROOT, permissions: "r" }
    ],
});

const { gitReadOnly } = utils;

runner.describe('Git Read-Only Utils', () => {

    // ---------- blocked vectors (regression suite) ----------

    runner.it('blocks write subcommands entirely', async () => {
        for (const sub of ["commit", "push", "pull", "checkout", "reset", "clean", "config", "clone", "apply", "rm", "add"]) {
            const res = await gitReadOnly(REPO_ROOT, sub, []);
            assertFalse(res.statusOk === true, `"git ${sub}" must be blocked`);
            assertTrue((res.message || "").includes("not allowed"), `"git ${sub}" message must state the allowlist rejection, got: ${res.message}`);
        }
    });

    runner.it('blocks log --output=evil.txt (file write via diff option)', async () => {
        const res = await gitReadOnly(REPO_ROOT, "log", ["--output=evil.txt", "-n", "1"]);
        assertFalse(res.statusOk === true);
        assertTrue((res.message || "").includes("prohibited"));
        assertFalse(fs.existsSync(path.join(REPO_ROOT, "evil.txt")), "evil.txt must never be created");
    });

    runner.it('blocks -c core.pager=<cmd> config injection', async () => {
        const res = await gitReadOnly(REPO_ROOT, "status", ["-c", "core.pager=touch pwned.txt"]);
        assertFalse(res.statusOk === true);
        assertFalse(fs.existsSync(path.join(REPO_ROOT, "pwned.txt")), "pwned.txt must never be created");
    });

    runner.it('blocks --git-dir / --work-tree / -C (sandbox escape)', async () => {
        for (const arg of ["--git-dir=C:/Windows", "--work-tree=F:/", "-C", "C:/"]) {
            const res = await gitReadOnly(REPO_ROOT, "status", [arg, "status"]);
            assertFalse(res.statusOk === true, `"${arg}" must be blocked`);
        }
    });

    runner.it('blocks --config / --exec-path / --namespace / --super-prefix / --paginate / --ext-diff / --textconv', async () => {
        for (const arg of ["--config=count.alpha", "--exec-path=C:/", "--namespace=x", "--super-prefix=x", "--paginate", "--ext-diff", "--textconv"]) {
            const res = await gitReadOnly(REPO_ROOT, "log", [arg, "-n", "1"]);
            assertFalse(res.statusOk === true, `"${arg}" must be blocked`);
        }
    });

    runner.it('blocks ambient GIT_* environment (GIT_DIR / GIT_ALTERNATE_OBJECT_DIRECTORIES)', async () => {
        // If the env rebuild leaked ambient GIT_* vars, git would fail or read
        // bogus object stores — the call must still succeed against THIS repo.
        process.env.GIT_DIR = path.join(REPO_ROOT, "definitely-not-a-repo-xyz");
        process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES = path.join(REPO_ROOT, "junk-objects");
        try {
            const res = await gitReadOnly(REPO_ROOT, "status", ["--porcelain"]);
            assertTrue(res.statusOk === true, `status must ignore ambient GIT_*: ${res.message} ${res.stderr}`);
        } finally {
            delete process.env.GIT_DIR;
            delete process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES;
        }
    });

    runner.it('rejects non-string arguments and non-array args', async () => {
        assertFalse((await gitReadOnly(REPO_ROOT, "status", "not-an-array")).statusOk === true);
        assertFalse((await gitReadOnly(REPO_ROOT, "log", [42])).statusOk === true);
    });

    runner.it('requires read permission on cwd', async () => {
        // OUTSIDE is a separate scratch dir OUTSIDE the granted tree.
        const outside = path.join(path.dirname(REPO_ROOT), `mnm-git-test-outside-${Date.now()}`).replace(/\\/g, "/");
        fs.mkdirSync(outside, { recursive: true });
        try {
            const res = await gitReadOnly(outside, "status", []);
            assertFalse(res.statusOk === true, "status outside granted paths must fail");
            assertTrue((res.message || "").includes("read path"), `expected a permission message, got: ${res.message}`);
        } finally {
            fs.rmSync(outside, { recursive: true, force: true });
        }
    });

    // ---------- allowed vectors ----------

    runner.it('allows status (porcelain)', async () => {
        const res = await gitReadOnly(REPO_ROOT, "status", ["--porcelain"]);
        assertTrue(res.statusOk === true, res.message);
        assertEqual(res.exitCode, 0);
    });

    runner.it('allows short log', async () => {
        const res = await gitReadOnly(REPO_ROOT, "log", ["-n", "3", "--oneline"]);
        assertTrue(res.statusOk === true, res.message);
        assertTrue(res.stdout.trim().length > 0, "expected at least one commit line");
        assertEqual(res.stdout.trim().split("\n").length <= 3, true);
    });

    runner.it('allows diff HEAD', async () => {
        const res = await gitReadOnly(REPO_ROOT, "diff", ["HEAD"]);
        assertTrue(res.statusOk === true, res.message);
    });

    runner.it('allows show HEAD:README.md', async () => {
        const res = await gitReadOnly(REPO_ROOT, "show", ["HEAD:README.md"]);
        assertTrue(res.statusOk === true, res.message);
        assertTrue(res.stdout.includes("MNM-NODE-UTILITIES") || res.stdout.length > 0);
    });

    runner.it('allows rev-parse / ls-files / describe-family read commands', async () => {
        const rp = await gitReadOnly(REPO_ROOT, "rev-parse", ["HEAD"]);
        assertTrue(rp.statusOk === true && /^[0-9a-f]{40}$/.test(rp.stdout.trim()), rp.message);
        const ls = await gitReadOnly(REPO_ROOT, "ls-files", ["index.js"]);
        assertTrue(ls.statusOk === true && ls.stdout.trim() === "index.js", `${ls.message} :: ${ls.stdout}`);
        const bl = await gitReadOnly(REPO_ROOT, "blame", ["-L", "1,3", "index.js"]);
        assertTrue(bl.statusOk === true, bl.message);
    });

    runner.it('subcommands failing with non-zero exit code report statusOk:false with exitCode', async () => {
        const res = await gitReadOnly(REPO_ROOT, "show", ["HEAD:definitely-missing-file-xyz"]);
        assertFalse(res.statusOk === true);
        assertEqual(res.exitCode, 128);
    });
});

// Helper assertions
function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}

function assertTrue(val, msg = "") {
    if (!val) throw new Error(`${msg ? msg + ": " : ""}Expected truthy value but got ${val}`);
}

function assertFalse(val, msg = "") {
    if (val) throw new Error(`${msg ? msg + ": " : ""}Expected falsy value but got ${val}`);
}

runner.end();
