import getUtilities from '../index.js';
import TestRunner from './test-runner.js';
import * as path from 'path';
import * as fs from 'fs';

const runner = new TestRunner();
const dirname = import.meta.dirname;

const TEST_BASE_DIR = path.join(dirname, "sample-directory").replace(/\\/g, "/");
if (!fs.existsSync(TEST_BASE_DIR)) {
    fs.mkdirSync(TEST_BASE_DIR, { recursive: true });
}

const utils = getUtilities({
    userAllowedPaths: [
        { path: TEST_BASE_DIR, permissions: "rwdx" }
    ],
});

const { hashString, hashFile } = utils;

const getTestFile = (name) => path.join(TEST_BASE_DIR, `hash-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`);

runner.describe('Hash Utils', () => {

    // --- known vectors (sha256 of "abc" etc.) ---
    runner.it('hashString: sha256 known vector ("abc")', () => {
        assertEqual(hashString("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    });

    runner.it('hashString: sha512 known vector ("abc")', () => {
        assertEqual(hashString("abc", "sha512"),
            "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f");
    });

    runner.it('hashString: sha1 and md5 known vectors ("abc")', () => {
        assertEqual(hashString("abc", "sha1"), "a9993e364706816aba3e25717850c26c9cd0d89d");
        assertEqual(hashString("abc", "md5"), "900150983cd24fb0d6963f7d28e17f72");
    });

    runner.it('hashString: base64 output encoding', () => {
        // base64 of the raw sha256 digest of the empty string
        assertEqual(hashString("", "sha256", "base64"), "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=");
    });

    runner.it('hashString: allowlist rejects weak/exotic algorithms', () => {
        for (const algo of ["md4", "ripemd160", "shake256", "sm3", "getHashes"]) {
            let threw = false;
            try { hashString("x", algo); } catch (err) { threw = (err.message || "").includes("Unsupported hash algorithm"); }
            assertTrue(threw, `'${algo}' must be rejected`);
        }
    });

    runner.it('hashString: rejects invalid output encoding', () => {
        let threw = false;
        try { hashString("x", "sha256", "base32"); } catch (err) { threw = (err.message || "").includes("Unsupported output encoding"); }
        assertTrue(threw);
    });

    // --- hashFile ---
    runner.it('hashFile: streaming digest matches string digest', async () => {
        const filePath = getTestFile("payload.txt");
        try {
            fs.writeFileSync(filePath, "abc");
            const digest = await hashFile(filePath);
            assertEqual(digest, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        } finally {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
    });

    runner.it('hashFile: large file streams without full read (multi-MB)', async () => {
        const filePath = getTestFile("big.bin");
        try {
            const chunk = Buffer.alloc(1024 * 1024, "a"); // 1 MiB
            const fd = fs.openSync(filePath, "w");
            for (let i = 0; i < 5; i += 1) fs.writeSync(fd, chunk);
            fs.closeSync(fd);
            const crypto = await import('crypto');
            const full = Buffer.concat([chunk, chunk, chunk, chunk, chunk]);
            const expected = crypto.createHash("sha256").update(full).digest("hex");
            const digest = await hashFile(filePath, "sha256");
            assertEqual(digest, expected);
        } finally {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
    });

    runner.it('hashFile: denied outside allowed paths', async () => {
        let threw = false;
        try {
            await hashFile(path.join(dirname, "..", "package.json"));
        } catch (err) {
            threw = (err.message || "").includes("Denied Access Error");
        }
        assertTrue(threw, "hashFile outside allowed paths must throw Denied Access Error");
    });

    runner.it('hashFile: missing file rejects', async () => {
        let threw = false;
        try {
            await hashFile(path.join(TEST_BASE_DIR, "definitely-missing-file-xyz.bin"));
        } catch {
            threw = true;
        }
        assertTrue(threw);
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

runner.end();
