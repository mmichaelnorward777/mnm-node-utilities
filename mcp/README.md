# mnm-node-utilities — Standalone MCP Server

A self-contained [Model Context Protocol](https://modelcontextprotocol.io) server
(stdio transport) that exposes the [`mnm-node-utilities`](../README.md) utility
library to any MCP client (Claude Desktop, IDE extensions, the MCP
Inspector, …) — by default through a curated 53-tool surface sized for agent
context budgets, with the full 165-tool catalog one flag away.

**Docs map**

| I want to… | Read |
|---|---|
| install, configure allowed paths/hosts, wire into a client | this README |
| see every tool, its arguments, and what the toolsets contain | [`TOOLS.md`](TOOLS.md) |
| read the argument-level catalog of all 145 MCP-exposed functions | [`docs/mcp.md`](../docs/mcp.md) |
| deploy hardened (container/systemd, the honest threat model) | [`DEPLOYMENT.md`](DEPLOYMENT.md) |
| hand off repo state to the next session | [`current-agenda.md`](../current-agenda.md) |

The parent library stays a **zero-dependency** package: all MCP-specific
dependencies (`@modelcontextprotocol/sdk`, `zod`) are owned by this folder's
`package.json`. **No tool logic is duplicated here** — `server.js` only hosts
the tool-descriptor catalog (`tools/secondary-all-tools.js`, moved here from
the repo root `tools.js`) plus `callbacks-registry.js`, selecting a subset via
its [toolset](#toolsets--which-tools-get-registered) option — exactly as the
host contract in [`docs/mcp.md`](../docs/mcp.md) prescribes.

## Quick start

```bash
cd mcp
npm install
node server.js --allowed-paths '[{"path":"F:/data/workspace","permissions":"rwd"}]'
```

Or via npm scripts (same defaults):

```bash
npm start            # equivalent to: node server.js
npm test             # end-to-end smoke test (spawns the server over stdio)
```

> **Do not run `npm install` at the repository root** — the root package must
> stay dependency-free. Install here, inside `mcp/`.

### Run with the MCP Inspector

```bash
npx @modelcontextprotocol/inspector node server.js --allowed-paths '[{"path":"F:/data/workspace","permissions":"rwd"}]'
```

### MCP client configuration

Typical `mcpServers` entry for a client:

```json
{
  "mcpServers": {
    "mnm-node-utilities": {
      "command": "node",
      "args": [
        "F:/mnm-node-utilities/mcp/server.js",
        "--allowed-paths",
        "[{\"path\":\"F:/data/workspace\",\"permissions\":\"rwd\"}]"
      ]
    }
  }
}
```

(Or set `MNM_ALLOWED_PATHS` / `MNM_CONFIG` in the client's `env` block instead
of CLI args — see [Configuration](#configuration--userallowedpaths).)

## Configuration — `userAllowedPaths`

The server enforces the library's file-system permission model. You must tell
it which locations it may touch. Four channels, in **precedence order**:

1. **`--allowed-paths <json>`** — inline JSON array (CLI argument)
2. **`--config <path>`** — a JSON **config file** (see below)
3. **`MNM_ALLOWED_PATHS`** — inline JSON array (environment variable)
4. **`MNM_CONFIG`** — path to a JSON config file (environment variable)

All four carry the same entries used by the library
(see [`index.js`](../index.js)):

```json
[
  { "path": "F:/data/workspace", "permissions": "rwd" },
  { "path": "F:/data/execute",   "permissions": "x"   },
  "F:/another/read-only/dir"
]
```

- `permissions` is a string of letters: `r` read, `w` write, `d` delete,
  `x` execute (e.g. `"rwdx"`).
- A plain string entry is granted read-only by the library.
- Paths may use `/` or `\`; the library normalizes to `/`.

### JSON config file (`--config` / `MNM_CONFIG`)

A file can hold either the bare array above, or an object that wraps it
(and optionally adds the network allowlist):

```json
{
  "userAllowedPaths": [
    { "path": "F:/data/workspace", "permissions": "rwd" }
  ],
  "networkAllowedHosts": ["api.example.com", "*.cdn.example.org"]
}
```

```bash
node server.js --config ./mcp-allowed-paths.json
```

The file is **read with `fs` and parsed as JSON data only** — it is never
required, imported, or executed like code. Keep it strict JSON (comments and
JS expressions are not valid JSON and will be rejected with a clear error).
Missing files, invalid JSON, and wrong shapes all exit immediately with
`1` and a stderr message — the server never silently starts with a partial
or guessed grant list.

### ⚠️ Fail-closed boot — the auto-safe-paths fallback is opt-in

If you provide **none of the four** configuration channels, the server
**refuses to boot** (exit 1) — since 2026-12-16 this is an explicit decision
rather than a warning. The historical fallback auto-detected "safe writable
paths" (home directory, app-data folders, secondary drives and mounted
volumes) and granted them **FULL `rwdx`** permissions: convenient on a
single-user workstation, an open file-system grant everywhere else. If you
deliberately want it, say so explicitly:

```bash
node server.js --allow-auto-paths          # or MNM_ALLOW_AUTO_PATHS=1
```

(Pre-4.0.0 behavior — warn and serve — is now opt-in only; that's one of the
4.0.0 breaking changes.)

All server logging goes to **stderr** — stdout carries only JSON-RPC frames.

## Configuration — network gating (`fetch-url`)

The `fetch-url` tool extends the permission thesis to the network and is
**deny-by-default twice**: the host must match an allowlist entry, *and* the
tool must be included in the [toolset](#toolsets--which-tools-get-registered)
(it is NOT in `primary`). Channels, in precedence order:

1. **`--allowed-hosts <json>`** — inline array of host entries
2. **`--config` file** — `"networkAllowedHosts"` key
3. **`MNM_ALLOWED_HOSTS`** — inline array (env)

Entry grammar: `example.com` (exact, any port), `*.example.com` (domain +
subdomains), `example.com:8443` (pinned port), `127.0.0.1` / `[::1]:8080`
(IP literals), `localhost` (loopback alias, for local testing).

Enforced per hop (incl. redirects, followed manually): http(s) scheme only;
GET/HEAD only; the hostname's **resolved addresses** must be public (SSRF:
loopback/private/CGNAT/link-local/multicast rejected unless the operator
granted an IP literal or `localhost`); body streamed with `maxBytes` cap and
`timeoutMs`. The DNS-rebinding caveat and full semantics:
[`docs/network-utils.md`](../docs/network-utils.md).

## Transport — stdio (default) or Streamable HTTP

By default the server speaks MCP over **stdio** (the usual way an MCP host spawns
it). For **remote / shared deployment** you can instead serve the MCP **Streamable
HTTP** transport (SSE + JSON) over Node's built-in `http`:

```bash
node server.js --config ./mcp-allowed-paths.json \
               --transport streamable-http \
               --http-host 127.0.0.1 --http-port 3000 \
               --bearer-token "$(openssl rand -hex 24)"
```

| Flag | Env | Default | Meaning |
|---|---|---|---|
| `--transport stdio\|streamable-http` | `MNM_TRANSPORT` | `stdio` | Wire transport. |
| `--http-host <host>` | `MNM_HTTP_HOST` | `127.0.0.1` | Bind address — **loopback by default**; a non-loopback host logs a network-exposure warning. |
| `--http-port <port>` | `MNM_HTTP_PORT` | `3000` | Port; `0` = ephemeral (the chosen port is logged on a `LISTENING <host> <port>` line). |
| `--bearer-token <token>` | `MNM_BEARER_TOKEN` | — | **Required for `streamable-http`.** |

**Auth is fail-closed.** `streamable-http` refuses to boot without a bearer
token (`MNM_BEARER_TOKEN` or `--bearer-token`), and there is **no unauthenticated
HTTP mode**: every request must carry `Authorization: Bearer <token>` (compared
in constant time). Each `initialize` opens its own session; SIGINT/SIGTERM drain
all sessions and close the listener (exit 0).

> ⚠️ Bearer-over-plain-HTTP is a **guardrail, not encryption** — put TLS in front
> of it (reverse proxy) and treat OS-level isolation as the real security
> boundary, exactly as in [DEPLOYMENT.md](DEPLOYMENT.md). A token on the command
> line is visible in the process list; prefer `MNM_BEARER_TOKEN`.

## Toolsets — which tools get registered

Not every deployment needs all 165 tools; 165 tool schemas cost an MCP client
~26,000 tokens of context per conversation. The server therefore defaults to a
**curated reduced set** and lets you select the full catalog or a custom list,
using the same argument/env pattern as the allowed-paths config:

| Channel | Values |
|---|---|
| `--toolset <name\|path>` | `primary` (default), `all`, or path to a JSON file of `urlName`s |
| `MNM_TOOLSET` | same values (CLI arg wins) |

- **`primary` (default)** — the 53-tool curated set in
  [`tools/primary-reduced.js`](tools/primary-reduced.js): permission-gated
  file system (incl. `append-file`, `search-in-files`, `find-files-by-pattern`),
  sandboxed exec, entropy (`generate-uuid`), deterministic date/timezone math
  (incl. DST-safe date arithmetic + cron `next-runs`), semver
  compare/satisfies, URL decomposition, bulk data operations, `hash-file`, `git-read-only`, and
  `parse-validated-json`. Pure string/case transforms, duplicated helpers,
  whole-table dumps, the callback subsystem, `spawn-on-child-process` (zombie
  factory over MCP — demoted 2026-12-16), and `fetch-url` (needs operator
  host grants) are **not registered by default** — roughly 70% less client
  context, no loss of agent-critical capability.
- **`all`** — the entire catalog (165 async tools; the 12 `isSync` variants
  are always skipped per the host contract), including the callback/registry
  tools. Note `register-callback` accepts arbitrary function code — expose it
  only in trusted deployments.
- **custom file** — strict JSON: a bare array of `urlName`s or
  `{ "tools": [...] }`. Parsed as data only. Unknown names fail the boot
  (fail-closed), so typos can't silently shrink your surface:
  ```json
  ["generate-uuid", "read-file", "write-file", "fetch-url"]
  ```

```bash
node server.js --config ./allowed-paths.json --toolset all
node server.js --toolset ./my-toolset.json
```

Tool selection happens in the server's registration loop only — `tools.js`'s
successor, the full catalog, is untouched:

```
mcp/tools/secondary-all-tools.js   the complete 169-descriptor catalog
                                   (moved from the repo root `tools.js`;
                                   root `index.js` still re-exports it as
                                   `getMcpTools` for external hosts)
mcp/tools/primary-reduced.js       the curated default list (edit this to
                                   shape your own primary set)
```

## Behavior notes

- **Registered tools:** depends on the [toolset](#toolsets--which-tools-get-registered) —
   **53** by default (`primary`), **165** with `all` (177 total names: 169
  catalog descriptors + 8 added by the callback registry). The 12
  `isSync: true` variants (e.g. `readdir-sync`, `read-file-sync`) are always
  skipped during registration per the documented host contract — each has an
  async counterpart, so no capability is lost.
- **Structured output:** every tool declares an `outputSchema`; the server
  wraps each library handler so its JSON text payload is also returned as
  `structuredContent` and validated against the declared schema.
- **Tool annotations:** every tool publishes standard MCP `annotations`
  (`readOnlyHint`/`destructiveHint`/`idempotentHint`/`openWorldHint`) so clients
  can auto-allow read-only tools and prompt only on mutating/code-executing
  ones. The classification is centralized in
  [`tools/tool-annotations.js`](tools/tool-annotations.js) (override a descriptor
  via `metadata.annotations`). Adding a new fs-mutating tool means adding it to
  `DESTRUCTIVE_FS` there, or it defaults to `readOnlyHint: true`.
- **Permission denials** return a normal tool error (`isError: true`) with the
  library's `Denied Access Error` message — they never crash the server.
- **MCP resources (mission #6c):** `resources/list` + `resources/read` expose
  read-only state without a tool call: `mnm://allowed-paths` (the active grants
  as the permission engine holds them), `mnm://config` (versions, transport,
  active toolset, network grants, grant mode — deliberately secret-free), and
  the template `mnm://tree/{path}` where `path` is
  `encodeURIComponent(absolute directory)`. The tree listing advertises only
  read-granted roots, and every read re-checks the grant — a crafted URI can
  never escape the allowlist (denied reads return a JSON-RPC error, server
  stays up).
- **Progress notifications (mission #6b):** calls carrying a progress token in
  `_meta` (how MCP clients request updates) receive standard
  `notifications/progress` frames while `search-in-files`,
  `get-all-files-recursively`, and the five `delete-all-*` tools work — the
  first report always fires, then a 200 ms throttle; progress is best-effort
  and can never break the tool call.
- **Continuation cursors (mission #6d):** `search-in-files` and
  `find-files-by-pattern` accept an optional `cursor` argument
  (`"start"`, then follow `nextCursor`) to page results past the cap. Default
  (no `cursor`) output is bit-for-bit unchanged — this is opt-in and additive,
  not a breaking schema change. `tree` keeps its existing `depth`/`maxEntries`
  fail-safe caps instead of pagination (nested output doesn't slice into flat
  pages).
- **Callback tools** (`register-callback`, `list-callbacks`, …) are wired via
  `initializeCallbackRegistry` and live in the server process for its lifetime.

## Layout

```
mcp/
├── package.json     owns @modelcontextprotocol/sdk + zod (NOT the repo root)
├── server.js        transport + registration + configuration only
├── tools/
│   ├── secondary-all-tools.js   full 169-descriptor catalog (moved from root tools.js)
│   └── primary-reduced.js       curated default list of 53 urlNames
├── TOOLS.md                     per-tool reference + toolset/custom-set usage
├── Dockerfile                   hardened non-root container image (see DEPLOYMENT.md)
├── DEPLOYMENT.md                container/systemd posture + honest threat model
├── test/
│   └── smoke.js     end-to-end stdio smoke test (npm test)
└── README.md        this file
```

## Testing

```bash
npm test
```

Spawns `server.js` over stdio across toolset modes and config channels and
asserts (128 checks): default registration equals the curated primary set
exactly (53); `--toolset all` registers 165 with the callback registry
lifecycle (register → list → status → clear); `MNM_TOOLSET` env and a custom
toolset JSON file are honored; unknown toolset values/names fail closed;
oversized `tools/call` argument structures are rejected (InvalidParams)
without killing the server; `fetch-url` gating against a loopback test server
(allowlisted host passes, no-config denies, `--allowed-hosts` and config
`networkAllowedHosts` echo grants, a redirect escaping the allowlist is
rejected per hop, `extractText:true` returns extracted HTML text); permission
checks inside/outside the allowed set; a permission-denied `read-file` call;
the `url-to-query-string-object` object/null shapes; primary-wire checks for
the stats/data, DST-safe date/cron, semver compare/satisfies, and `strip-html`
tools; `--allowed-paths`, `--config`,
and `MNM_CONFIG` permission echoing; and missing/malformed config files exiting
with errors. Mission #6 checks: `resources/list` + `resources/read` for
`mnm://allowed-paths` (non-granted paths never appear), `mnm://config`, and the
gated `mnm://tree/{path}` template (granted read succeeds, outside-grant read
errors and the server survives); `notifications/progress` observed on
`search-in-files` and `delete-all-files-in-dir-path` when the call carries a
progress token; and cursor pagination (`cursor`/`nextCursor` full-set walk,
clean termination, invalid cursor → `error` field, legacy default output has no
`nextCursor`). Graceful shutdown (SIGINT → exit 0) is asserted in the CI ubuntu
job — external signals are not deliverable to the spawned server on Windows, so
the check
skips there.
