import * as dns from "dns";
import * as net from "net";
import { stripHtml } from "./string-utils.js";

/**
 * Gated network access (zero-dependency, global `fetch`).
 *
 * The library's permission thesis extended to the network: fetchUrl is
 * FAIL-CLOSED. With no `networkAllowedHosts` configured, every call is denied.
 *
 * Allowlist entry grammar (matched against the URL's hostname):
 *   example.com        exact host, any port
 *   *.example.com      example.com and every subdomain, any port
 *   example.com:8080   exact host pinned to one port
 *   127.0.0.1          IP literal (bracket form "[::1]:8080" also accepted)
 *   localhost          loopback alias — allows 127.0.0.1/::1 (local testing)
 *
 * SSRF controls (applied to every hop of a redirect chain):
 *   - scheme restricted to http(s);
 *   - the hostname is resolved (dns.lookup) BEFORE the request and every
 *     resolved address must be PUBLIC — loopback, private (RFC1918), CGNAT,
 *     link-local, multicast and reserved ranges are rejected — UNLESS the
 *     matching allowlist entry was an IP literal or `localhost` (the operator
 *     explicitly granted that machine);
 *   - redirects are followed manually (redirect:"manual") so every hop is
 *     re-validated; chains are capped at `maxRedirects`;
 *   - the response body is streamed and hard-capped at `maxBytes`.
 *
 * KNOWN LIMITATION (documented honestly, per design): a DNS-rebinding server
 * can answer the pre-flight lookup with a public IP and the request's own
 * resolution with a private one (TOCTOU). The pre-resolution check narrows the
 * window but does not close it — closing it requires pinning the connection to
 * the resolved IP (a custom dispatcher/agent). Only allow hosts you trust.
 *
 * extractText: true (mission #12, 2026-12-18) — for text/html and
 * application/xhtml+xml responses the body is replaced with stripHtml()'s
 * best-effort plain-text extraction (regex-based, explicitly NOT an HTML
 * parser — see docs/string-utils.md). Non-HTML text bodies come back as-is
 * with `extracted: false` and a note. The raw markup is never returned
 * alongside the extracted text.
 */
export default function getNetworkUtils({ networkAllowedHosts } = {}) {

    const hosts = (Array.isArray(networkAllowedHosts) ? networkAllowedHosts : [])
        .filter((entry) => typeof entry === "string" && entry.trim() !== "")
        .map((entry) => entry.trim().toLowerCase());

    const DEFAULT_TIMEOUT_MS = 15000;
    const DEFAULT_MAX_BYTES = 5_000_000;
    const DEFAULT_MAX_REDIRECTS = 5;
    const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

    // Parse one allowlist entry into { host, port (string|null), isIp, isLocalhost }
    function parseEntry(raw) {
        let value = raw;
        let port = null;
        if (value.startsWith("[")) {
            const close = value.indexOf("]");
            if (close === -1) return null;
            const hostPart = value.slice(1, close);
            const rest = value.slice(close + 1);
            const hostOk = net.isIP(hostPart) !== 0 || hostPart === "localhost";
            if (!hostOk) return null;
            if (rest === "") return { host: hostPart, port, isIp: net.isIP(hostPart) !== 0, isLocalhost: hostPart === "localhost" };
            if (rest.startsWith(":")) {
                if (!/^\d{1,5}$/.test(rest.slice(1))) return null;
                return { host: hostPart, port: rest.slice(1), isIp: net.isIP(hostPart) !== 0, isLocalhost: hostPart === "localhost" };
            }
            return null;
        }
        const colon = value.indexOf(":");
        if (colon !== -1) {
            const maybePort = value.slice(colon + 1);
            // A bare IPv6 must be bracketed; anything else with a colon is host:port.
            if (!/^\d{1,5}$/.test(maybePort)) return null;
            port = maybePort;
            value = value.slice(0, colon);
        }
        if (value === "") return null;
        return { host: value, port, isIp: net.isIP(value) !== 0, isLocalhost: value === "localhost" };
    }

    const parsedEntries = hosts.map((entry) => ({ raw: entry, ...(parseEntry(entry) || {}) }));

    function matchHost(hostname, port) {
        for (const entry of parsedEntries) {
            if (!entry.host) continue;
            const hostHit = entry.host.startsWith("*.")
                ? hostname === entry.host.slice(2) || hostname.endsWith(`.${entry.host.slice(2)}`)
                : hostname === entry.host;
            if (hostHit && (entry.port === null || entry.port === String(port))) {
                return entry;
            }
        }
        return null;
    }

    // ---- private/reserved address detection (SSRF guard) ----
    function isPrivateIPv4(address) {
        const parts = address.split(".").map(Number);
        if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true; // malformed → deny
        const [a, b] = parts;
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;    // CGNAT 100.64.0.0/10
        if (a === 169 && b === 254) return true;              // link-local
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 0) return true;                // 192.0.0.0/24 + TEST-NETs
        if (a === 192 && b === 168) return true;
        if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
        if (a === 198 && b === 51) return true;
        if (a === 203 && b === 0) return true;
        if (a >= 224) return true;                            // multicast + reserved
        return false;
    }

    function isPrivateIPv6(address) {
        const addr = address.toLowerCase().split("%")[0];
        if (addr === "::" || addr === "::1") return true;
        // IPv4-mapped (::ffff:a.b.c.d) — defer to the IPv4 rules
        const mapped = addr.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
        if (mapped) return isPrivateIPv4(mapped[1]);
        const head = addr.replace(/:/g, "").padEnd(8, "0").slice(0, 4);
        const first = parseInt(head.slice(0, 2), 16);
        if ((first & 0xfe) === 0xfc) return true;             // fc00::/7 unique-local
        if ((first & 0xc0) === 0xc0) return true;             // C000::/17 reserved
        if ((first & 0xff) === 0xfe) {
            const second = parseInt(head.slice(2, 4), 16);
            if ((second & 0xc0) === 0x80) return true;        // fe80::/10 link-local
        }
        if ((first & 0xff) === 0xff) return true;             // ff00::/8 multicast
        return false;
    }

    function isBlockedAddress(address) {
        const kind = net.isIP(address);
        if (kind === 4) return isPrivateIPv4(address);
        if (kind === 6) return isPrivateIPv6(address);
        return true; // unparseable → deny
    }

    // ---- response text heuristic ----
    function isTextContentType(contentType) {
        return /(^|\/)(text\/|application\/(json|xml|x-sh|x-yaml|javascript|csv|ld\+json))/i.test(contentType) ||
            /xml$/i.test(contentType);
    }

    // HTML content-types eligible for extractText (mission #12)
    function isHtmlContentType(contentType) {
        return /text\/html|application\/xhtml\+xml/i.test(contentType);
    }

    function buildFinal(response, body, currentUrl, bytes, truncated, redirectNoLocation, contentType, extra = {}) {
        return {
            ok: response.ok,
            status: response.status,
            statusText: response.statusText,
            headers: Object.fromEntries(response.headers.entries()),
            contentType: contentType ?? response.headers.get("content-type") ?? "",
            binary: false,
            body,
            bytes,
            truncated,
            finalUrl: currentUrl.toString(),
            ...(redirectNoLocation ? { message: "Redirect response without a Location header; returned as-is." } : {}),
            ...extra,
        };
    }

    async function fetchUrl({
        url,
        method = "GET",
        headers = {},
        timeoutMs = DEFAULT_TIMEOUT_MS,
        maxBytes = DEFAULT_MAX_BYTES,
        maxRedirects = DEFAULT_MAX_REDIRECTS,
        extractText = false,
    } = {}) {

        const httpMethod = String(method || "GET").toUpperCase();
        if (httpMethod !== "GET" && httpMethod !== "HEAD") {
            throw new Error(`fetchUrl supports GET and HEAD only (got '${httpMethod}').`);
        }
        if (!hosts.length) {
            throw new Error("Denied Access Error: no hosts are allowed — configure networkAllowedHosts (fail-closed by default).");
        }

        let current;
        try {
            current = new URL(url);
        } catch {
            throw new Error(`Invalid URL: ${url}`);
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));

        try {
            let hop = 0;
            // eslint-disable-next-line no-constant-condition
            while (true) {
                // 1. scheme + allowlist gate on THIS hop
                if (current.protocol !== "http:" && current.protocol !== "https:") {
                    throw new Error(`Denied Access Error: URL scheme '${current.protocol}' is not allowed (http/https only).`);
                }
                const hostname = current.hostname.toLowerCase().replace(/^\[|\]$/g, "");
                const port = current.port || (current.protocol === "https:" ? "443" : "80");
                const entry = matchHost(hostname, port);
                if (!entry) {
                    throw new Error(`Denied Access Error: host '${current.hostname}' is not in networkAllowedHosts.`);
                }

                // 2. SSRF check: resolve and validate every address (skipped only
                //    when the operator explicitly granted an IP literal / localhost)
                if (!entry.isIp && !entry.isLocalhost) {
                    let resolved;
                    try {
                        resolved = await dns.promises.lookup(hostname, { all: true });
                    } catch (err) {
                        throw new Error(`DNS lookup failed for '${hostname}': ${err.message}`);
                    }
                    if (!resolved.length) throw new Error(`DNS lookup returned no addresses for '${hostname}'.`);
                    for (const { address } of resolved) {
                        if (isBlockedAddress(address)) {
                            throw new Error(`Denied Access Error: '${hostname}' resolves to a private/reserved address (${address}); direct grants require an IP-literal or 'localhost' allowlist entry.`);
                        }
                    }
                }

                // 3. request the hop
                const response = await fetch(current.toString(), {
                    method: httpMethod,
                    headers,
                    redirect: "manual",
                    signal: controller.signal,
                });

                // 4. redirects are re-validated from the top (fresh hop count)
                if (REDIRECT_STATUSES.has(response.status)) {
                    const location = response.headers.get("location");
                    await response.body?.cancel().catch(() => {});
                    if (!location) return buildFinal(response, null, current, 0, false, true);
                    hop += 1;
                    if (hop > maxRedirects) {
                        throw new Error(`Denied Access Error: exceeded maxRedirects (${maxRedirects}).`);
                    }
                    current = new URL(location, current);
                    continue;
                }

                // 5. read the capped body
                const contentType = response.headers.get("content-type") || "";
                if (httpMethod === "HEAD" || !response.body) {
                    return buildFinal(response, null, current, 0, false, false, contentType);
                }
                if (!isTextContentType(contentType)) {
                    await response.body.cancel().catch(() => {});
                    return {
                        ok: response.ok,
                        status: response.status,
                        statusText: response.statusText,
                        headers: Object.fromEntries(response.headers.entries()),
                        contentType,
                        binary: true,
                        body: null,
                        bytes: 0,
                        truncated: false,
                        finalUrl: current.toString(),
                        message: `Response is not text (content-type '${contentType}'); fetchUrl returns text bodies only and discarded it.`,
                    };
                }

                const reader = response.body.getReader();
                const chunks = [];
                let total = 0;
                let truncated = false;
                // eslint-disable-next-line no-constant-condition
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    if (total + value.length > maxBytes) {
                        const room = maxBytes - total;
                        if (room > 0) chunks.push(value.slice(0, room));
                        total = maxBytes;
                        truncated = true;
                        await reader.cancel().catch(() => {});
                        break;
                    }
                    chunks.push(value);
                    total += value.length;
                }
                const body = Buffer.concat(chunks).toString("utf8");

                // extractText (mission #12): HTML responses replace the body with
                // stripHtml()'s best-effort plain-text extraction. Non-HTML text
                // responses are untouched but flagged extracted:false with a note.
                if (extractText === true) {
                    if (isHtmlContentType(contentType)) {
                        return buildFinal(response, stripHtml(body), current, total, truncated, false, contentType, { extracted: true });
                    }
                    return buildFinal(response, body, current, total, truncated, false, contentType, {
                        extracted: false,
                        message: `extractText was requested but content-type '${contentType}' is not HTML; body returned as-is.`
                    });
                }

                return buildFinal(response, body, current, total, truncated, false, contentType);
            }
        } finally {
            clearTimeout(timer);
        }
    }

    return {
        fetchUrl,
    };
}
