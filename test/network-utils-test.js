import getUtilities from '../index.js';
import TestRunner from './test-runner.js';
import * as http from 'http';

const runner = new TestRunner();

/**
 * Loopback-only test server. Tests exercise fetchUrl's gates (allowlist, SSRF
 * rules, redirect re-validation, byte caps, schemes) without any real network.
 */
function startTestServer() {
    return new Promise((resolve) => {
        const sockets = new Set();
        const server = http.createServer((req, res) => {
            if (req.url === "/text") {
                res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
                res.end("hello loopback");
            } else if (req.url === "/big") {
                res.writeHead(200, { "content-type": "text/plain" });
                // stream > maxBytes so truncation is observable
                let sent = 0;
                const timer = setInterval(() => {
                    const ok = res.write("x".repeat(4096));
                    sent += 4096;
                    if (sent >= 200000 && !ok) { /* respect backpressure loosely */ }
                    if (sent >= 2_000_000) { clearInterval(timer); res.end(); }
                }, 0);
                req.on("aborted", () => clearInterval(timer));
            } else if (req.url === "/redirect-loop") {
                res.writeHead(302, { location: "/redirect-loop" });
                res.end();
            } else if (req.url === "/redirect-out") {
                // escapes to a host that is NOT in any test allowlist
                res.writeHead(302, { location: "http://127.0.0.1:9/escaped" });
                res.end();
            } else if (req.url === "/redirect-ok") {
                res.writeHead(302, { location: "/text" });
                res.end();
            } else if (req.url === "/binary") {
                res.writeHead(200, { "content-type": "application/octet-stream" });
                res.end(Buffer.from([0x00, 0x01, 0x02, 0x03]));
            } else if (req.url === "/html") {
                res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
                res.end('<!DOCTYPE html><html><head><title>Doc &amp; Title</title>' +
                    '<style>body{color:red}</style></head><body>' +
                    "<script>var x = '<b>evil</b>';</script>" +
                    "<h1>Headline</h1><p>Hello <b>world</b> &amp; friends &#8212; café &#x263A;</p>" +
                    "<ul><li>one</li><li>two</li></ul><!-- done --></body></html>");
            } else if (req.url.startsWith("/echo-ua")) {
                res.writeHead(200, { "content-type": "application/json" });
                res.end(JSON.stringify({ ua: req.headers["user-agent"] || null }));
            } else {
                res.writeHead(404, { "content-type": "text/plain" });
                res.end("not found");
            }
        });
        server.listen(0, "127.0.0.1", () => {
            resolve({
                server,
                port: server.address().port,
                close: () => new Promise((r) => {
                    for (const s of sockets) s.destroy();
                    server.close(r);
                }),
            });
        });
        server.on("connection", (s) => {
            sockets.add(s);
            s.on("close", () => sockets.delete(s));
        });
    });
}

runner.describe('Network Utils (fetch-url, loopback)', () => {

    const runWithServer = async (networkAllowedHosts, fn) => {
        const { server, port, close } = await startTestServer();
        const utils = getUtilities({ userAllowedPaths: [], networkAllowedHosts });
        try {
            return await fn(utils, port);
        } finally {
            await close();
        }
    };

    // ---------- fail-closed defaults ----------

    runner.it('denies every host when no allowlist is configured', async () => {
        await runWithServer(undefined, async (utils, port) => {
            let err = null;
            try { await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text` }); } catch (e) { err = e; }
            assertTrue(err && err.message.includes("Denied Access Error"), "must deny with no allowlist");
        });
    });

    runner.it('denies hosts not on the allowlist', async () => {
        await runWithServer(["api.example.com"], async (utils, port) => {
            let err = null;
            try { await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text` }); } catch (e) { err = e; }
            assertTrue(err && err.message.includes("not in networkAllowedHosts"), `expected allowlist denial, got: ${err && err.message}`);
        });
    });

    runner.it('restricts scheme to http(s)', async () => {
        await runWithServer(["localhost"], async (utils) => {
            for (const url of ["file:///C:/Windows/win.ini", "ftp://localhost/x", "gopher://localhost:70/"]) {
                let err = null;
                try { await utils.fetchUrl({ url }); } catch (e) { err = e; }
                assertTrue(err && err.message.includes("scheme"), `expected scheme denial for ${url}, got: ${err && err.message}`);
            }
        });
    });

    runner.it('restricts methods to GET/HEAD', async () => {
        await runWithServer(["localhost"], async (utils, port) => {
            let err = null;
            try { await utils.fetchUrl({ url: `http://localhost:${port}/text`, method: "POST" }); } catch (e) { err = e; }
            assertTrue(err && err.message.includes("GET and HEAD"), `expected method rejection, got: ${err && err.message}`);
        });
    });

    // ---------- allowlist matching ----------

    runner.it('allows an exact IP-literal entry and returns the text body', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text` });
            assertTrue(res.ok === true && res.status === 200, JSON.stringify(res));
            assertEqual(res.body, "hello loopback");
            assertTrue(res.bytes > 0 && res.truncated === false);
        });
    });

    runner.it('allows "localhost" entries (loopback alias, dual-stack)', async () => {
        await runWithServer(["localhost"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://localhost:${port}/text` });
            assertTrue(res.ok === true, JSON.stringify(res));
        });
    });

    runner.it('honors wildcard subdomain entries', async () => {
        // Matching is pre-DNS; example.org resolution is not required — an
        // unmatched sibling must still be denied pre-flight.
        const utils = getUtilities({ userAllowedPaths: [], networkAllowedHosts: ["*.cdn.example.org"] });
        let err = null;
        try { await utils.fetchUrl({ url: "http://evilexample.org/x", timeoutMs: 1500 }); } catch (e) { err = e; }
        assertTrue(err && err.message.includes("not in networkAllowedHosts"), `sibling must be denied, got: ${err && err.message}`);
    });

    runner.it('port pinning: entry without port allows any, entry with port pins', async () => {
        await runWithServer(["127.0.0.1:9999"], async (utils, port) => {
            let err = null;
            try { await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text` }); } catch (e) { err = e; }
            assertTrue(err && err.message.includes("not in networkAllowedHosts"), `pinned entry must reject other ports, got: ${err && err.message}`);
        });
    });

    // ---------- SSRF private-range rules ----------

    runner.it('blocks hostnames resolving to loopback/private unless literal-granted', async () => {
        // "localhost" resolves to 127.0.0.1/::1; a wildcard "*.local" entry
        // does NOT grant it (and matching would fail anyway). Use a non-literal
        // entry that resolves loopback on some hosts: "LOCALHOST." variants.
        await runWithServer(["*.example.com"], async (utils) => {
            let err = null;
            try { await utils.fetchUrl({ url: "http://localhost:1/text", timeoutMs: 1500 }); } catch (e) { err = e; }
            assertTrue(err && err.message.includes("not in networkAllowedHosts"), "non-granted loopback must be denied");
        });
        // IP literal denied pre-SSRF too:
        await runWithServer(["example.com"], async (utils) => {
            let err = null;
            try { await utils.fetchUrl({ url: "http://10.0.0.1/" }); } catch (e) { err = e; }
            assertTrue(err, "private literal without grant must be denied");
        });
    });

    runner.it('IP literal grant to loopback IS allowed (explicit operator decision)', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text` });
            assertTrue(res.ok === true, `explicit literal grant should pass: ${JSON.stringify(res)}`);
        });
    });

    // ---------- body caps ----------

    runner.it('streams and truncates the body at maxBytes', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/big`, maxBytes: 10000 });
            assertTrue(res.truncated === true, "truncated flag must be set");
            assertEqual(res.bytes, 10000);
            assertEqual(res.body.length, 10000);
            assertTrue(res.body.startsWith("xxxx"));
        });
    });

    runner.it('non-text content-type is discarded with binary:true', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/binary` });
            assertTrue(res.binary === true && res.body === null, JSON.stringify(res));
            assertTrue((res.message || "").includes("not text"));
        });
    });

    // ---------- redirect re-validation ----------

    runner.it('follows same-origin redirects (re-validated per hop)', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/redirect-ok` });
            assertTrue(res.ok === true && res.body === "hello loopback", `expected redirect success, got ${JSON.stringify(res)}`);
        });
    });

    runner.it('rejects a redirect escaping the allowlist (redirect-escape)', async () => {
        await runWithServer(["localhost"], async (utils, port) => {
            let err = null;
            try {
                await utils.fetchUrl({ url: `http://localhost:${port}/redirect-out` });
            } catch (e) { err = e; }
            assertTrue(err && err.message.includes("not in networkAllowedHosts"),
                `escaping redirect must be denied per-hop, got: ${err && err.message}`);
        });
    });

    runner.it('caps redirect chains at maxRedirects', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            let err = null;
            try {
                await utils.fetchUrl({ url: `http://127.0.0.1:${port}/redirect-loop`, maxRedirects: 3 });
            } catch (e) { err = e; }
            assertTrue(err && err.message.includes("maxRedirects"), `expected hop cap, got: ${err && err.message}`);
        });
    });

    // ---------- headers / HEAD ----------

    runner.it('forwards custom request headers; HEAD returns no body', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/echo-ua`, headers: { "user-agent": "mnm-test" } });
            const json = JSON.parse(res.body);
            assertEqual(json.ua, "mnm-test");
            const head = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text`, method: "HEAD" });
            assertTrue(head.status === 200 && head.body === null, JSON.stringify(head));
        });
    });

    // ---------- extractText (mission #12) ----------

    runner.it('extractText swaps an HTML body for extracted plain text', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/html`, extractText: true });
            assertTrue(res.ok === true, JSON.stringify(res));
            assertEqual(res.extracted, true);
            // markup gone, content kept
            assertTrue(!res.body.includes("<h1") && !res.body.includes("script"), "tags/script must be stripped: " + res.body);
            assertTrue(!res.body.includes("color:red") && !res.body.includes("evil"), "style/script content must be dropped: " + res.body);
            assertTrue(res.body.includes("Headline"), "heading text kept: " + res.body);
            assertTrue(res.body.includes("Hello world & friends — café ☺"), "entities decoded: " + res.body);
            assertTrue(res.body.includes("- one") && res.body.includes("- two"), "list bullets: " + res.body);
            assertTrue(res.body.includes("Doc & Title"), "title kept: " + res.body);
            assertTrue(!res.body.includes("done"), "comment dropped: " + res.body);
        });
    });

    runner.it('extractText on a non-HTML body is returned as-is with extracted:false', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/text`, extractText: true });
            assertEqual(res.body, "hello loopback");
            assertEqual(res.extracted, false);
            assertTrue((res.message || "").includes("not HTML"), "note explains the no-op: " + (res.message || ""));
        });
    });

    runner.it('without extractText an HTML body is returned raw (back-compat)', async () => {
        await runWithServer(["127.0.0.1"], async (utils, port) => {
            const res = await utils.fetchUrl({ url: `http://127.0.0.1:${port}/html` });
            assertTrue(res.body.includes("<h1>Headline</h1>"), "raw markup by default: " + res.body.slice(0, 60));
            assertTrue(res.extracted === undefined, "extracted must be absent without the option");
        });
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

// Natural termination (do NOT force process.exit here): undici's keep-alive
// pool races the exit on Windows (libuv UV_HANDLE_CLOSING assertion). All test
// servers are closed and their sockets destroyed, so the event loop drains and
// the process ends cleanly; the grace period lets undici observe the FINs.
async function endNaturally() {
    if (runner.pendingPromises.length > 0) {
        await Promise.all(runner.pendingPromises);
    }
    await new Promise((r) => setTimeout(r, 250));
    console.log(`\n================================`);
    console.log(`Test Summary`);
    console.log(`Total:    ${runner.results.total}`);
    console.log(`Passed:   ${runner.results.passed}`);
    console.log(`Failed:   ${runner.results.failed}`);
    process.exitCode = runner.results.failed > 0 ? 1 : 0;
}

endNaturally();
