## Module: `network-utils`

Gated network access (zero-dependency — Node's global `fetch` + `dns`). This extends the library's permission thesis to the network: like file paths, hosts must be **explicitly granted**, and the default is **deny everything**.

### Configuration

`getUtilities({ networkAllowedHosts: [...] })` — a plain array of host entries:

| Entry | Meaning |
|---|---|
| `example.com` | exact host, any port |
| `*.example.com` | `example.com` **and** every subdomain, any port |
| `example.com:8443` | exact host **pinned** to one port |
| `127.0.0.1` / `[::1]:8080` | IP literal (brackets required for bare IPv6) |
| `localhost` | loopback alias — explicitly allows `127.0.0.1`/`::1` (local testing) |

With the standalone MCP server (`mcp/server.js`) the same list arrives via
`--allowed-hosts <json>`, the config file's `"networkAllowedHosts"` key, or
`MNM_ALLOWED_HOSTS`. When nothing is configured, `fetch-url` denies **every**
request (`Denied Access Error`) — fail-closed.

### Testing the Module

```bash
npm run test-network-utils
```

### API Reference

#### 1. `fetchUrl({ url, method, headers, timeoutMs, maxBytes, maxRedirects, extractText })`

Fail-closed HTTP fetch.

*   **Arguments:**
    *   `url` (`string`): absolute `http(s)` URL — any other scheme rejected.
    *   `method` (`string`, optional): `GET` (default) or `HEAD` **only** — no write verbs; the server cannot mutate remote state through this tool.
    *   `headers` (`Object`, optional): plain request headers.
    *   `timeoutMs` (`number`, optional): overall deadline (default `15000`).
    *   `maxBytes` (`number`, optional): streamed body cap (default `5,000,000`); overflow truncates and sets `truncated: true`.
    *   `maxRedirects` (`number`, optional): hop cap (default `5`).
    *   `extractText` (`boolean`, optional): default `false`. For `text/html` / `application/xhtml+xml` responses, the body is replaced with `stripHtml`'s best-effort plain-text extraction (`extracted: true`); non-HTML text bodies are returned unchanged with `extracted: false` and a `message`. (Mission #12 — closes the raw-HTML gap without an HTML-parser dependency.)
*   **Returns:**
    *   `Promise<{ ok, status, statusText, headers, contentType, body, binary, bytes, truncated, finalUrl, message?, extracted? }>`
        *   `body` is the UTF-8 text (or `null` for `HEAD`/no body/**non-text** responses — binary bodies are discarded with a `message`, since a text-returning tool has no honest way to hand back bytes). With `extractText: true` and an HTML response, `body` is the extracted plain text (`extracted: true`).
*   **Throws:**
    *   `Denied Access Error`: no host allowlisted, host not allowlisted, non-http(s) scheme, disallowed method, private/resolved-address violation, or redirect hop escaping the allowlist / exceeding `maxRedirects`.

### SSRF controls (every hop, before the request)

1. **Scheme:** `http:`/`https:` only.
2. **Allowlist:** the URL's hostname (and pinned port, if the entry has one)
   must match an entry — checked **per redirect hop** (redirects are followed
   manually with `redirect: "manual"`, so a granted host cannot launder a
   request to a non-granted one).
3. **Resolved-address check:** the hostname is resolved (`dns.lookup`) first
   and **every** address must be public — loopback, RFC1918, CGNAT
   (`100.64/10`), link-local, multicast and reserved ranges (IPv4 **and**
   IPv6, incl. IPv4-mapped) are rejected — **unless** the matching allowlist
   entry was an IP literal or `localhost` (the operator explicitly granted
   that machine).

### Known limitation — DNS rebinding (documented honestly)

The address check and the actual request are separate resolutions: a
rebinding server can answer the pre-flight lookup with a public IP and the
request's own resolution with a private one (TOCTOU). The pre-resolution
check **narrows** that window but does not close it. Closing it requires
pinning the connection to the resolved IP via a custom dispatcher/agent —
left undone here to keep the dependency surface at zero. **Only allowlist
hosts you trust**, and prefer network-level egress control (e.g.
`docker run --network none`, `RestrictAddressFamilies=`) as the real boundary
— see `mcp/DEPLOYMENT.md`.
