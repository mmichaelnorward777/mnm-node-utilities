# mnm-node-utilities — Standalone MCP Server

A self-contained [Model Context Protocol](https://modelcontextprotocol.io) server
(stdio transport) that exposes the [`mnm-node-utilities`](../README.md) utility
library to any MCP client (Claude Desktop, IDE extensions, the MCP
Inspector, …) — by default through a curated 33-tool surface sized for agent
context budgets, with the full 105-tool catalog one flag away.

**Docs map**

| I want to… | Read |
|---|---|
| install, configure allowed paths, wire into a client | this README |
| see every tool, its arguments, and what the toolsets contain | [`TOOLS.md`](TOOLS.md) |
| read the argument-level catalog of all 116 descriptors | [`docs/mcp.md`](../docs/mcp.md) |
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

A file can hold either the bare array above, or an object that wraps it:

```json
{
  "userAllowedPaths": [
    { "path": "F:/data/workspace", "permissions": "rwd" }
  ]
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

### ⚠️ Security warning — the auto-safe-paths fallback

If you provide **none of the four** configuration channels, the library falls
back to auto-detecting "safe writable paths" (home directory,
app-data folders, secondary drives and mounted volumes) and grants them
**FULL `rwdx`** permissions. On a single-user workstation this may be
acceptable; on anything else it is effectively an open file-system grant for
whatever agent is driving the MCP server. **Set explicit allowed paths in
production.** The server logs a loud stderr warning whenever it starts in this
mode.

All server logging goes to **stderr** — stdout carries only JSON-RPC frames.

## Toolsets — which tools get registered

Not every deployment needs all 105 tools; 105 tool schemas cost an MCP client
~21,000 tokens of context per conversation. The server therefore defaults to a
**curated reduced set** and lets you select the full catalog or a custom list,
using the same argument/env pattern as the allowed-paths config:

| Channel | Values |
|---|---|
| `--toolset <name\|path>` | `primary` (default), `all`, or path to a JSON file of `urlName`s |
| `MNM_TOOLSET` | same values (CLI arg wins) |

- **`primary` (default)** — the 33-tool curated set in
  [`tools/primary-reduced.js`](tools/primary-reduced.js): permission-gated
  file system, sandboxed exec, entropy (`generate-uuid`), deterministic
  date/timezone math, URL decomposition, bulk data operations, and
  `parse-validated-json`. Pure string/case transforms, duplicated helpers,
  whole-table dumps, and the callback subsystem are **not registered by
  default** — roughly 70% less client context, no loss of
  agent-critical capability.
- **`all`** — the entire catalog (105 async tools; the 11 `isSync` variants
  are always skipped per the host contract), including the callback/registry
  tools. Note `register-callback` accepts arbitrary function code — expose it
  only in trusted deployments.
- **custom file** — strict JSON: a bare array of `urlName`s or
  `{ "tools": [...] }`. Parsed as data only. Unknown names fail the boot
  (fail-closed), so typos can't silently shrink your surface:
  ```json
  ["generate-uuid", "read-file", "write-file"]
  ```

```bash
node server.js --config ./allowed-paths.json --toolset all
node server.js --toolset ./my-toolset.json
```

Tool selection happens in the server's registration loop only — `tools.js`'s
successor, the full catalog, is untouched:

```
mcp/tools/secondary-all-tools.js   the complete 116-descriptor catalog
                                   (moved from the repo root `tools.js`;
                                   root `index.js` still re-exports it as
                                   `getMcpTools` for external hosts)
mcp/tools/primary-reduced.js       the curated default list (edit this to
                                   shape your own primary set)
```

## Behavior notes

- **Registered tools:** depends on the [toolset](#toolsets--which-tools-get-registered) —
  33 by default (`primary`), up to 105 (`all`). The 11 `isSync: true` variants
  (e.g. `readdir-sync`, `read-file-sync`) are always skipped during
  registration per the documented host contract — each has an async
  counterpart, so no capability is lost.
- **Structured output:** every tool declares an `outputSchema`; the server
  wraps each library handler so its JSON text payload is also returned as
  `structuredContent` and validated against the declared schema.
- **Permission denials** return a normal tool error (`isError: true`) with the
  library's `Denied Access Error` message — they never crash the server.
- **Callback tools** (`register-callback`, `list-callbacks`, …) are wired via
  `initializeCallbackRegistry` and live in the server process for its lifetime.

## Layout

```
mcp/
├── package.json     owns @modelcontextprotocol/sdk + zod (NOT the repo root)
├── server.js        transport + registration + configuration only
├── tools/
│   ├── secondary-all-tools.js   full 116-descriptor catalog (moved from root tools.js)
│   └── primary-reduced.js       curated default list of 33 urlNames
├── TOOLS.md                     per-tool reference + toolset/custom-set usage
├── test/
│   └── smoke.js     end-to-end stdio smoke test (npm test)
└── README.md        this file
```

## Testing

```bash
npm test
```

Spawns `server.js` over stdio across toolset modes and config channels and
asserts: default registration equals the curated primary set exactly;
`--toolset all` registers 105 with the callback registry lifecycle
(register → list → status → clear); `MNM_TOOLSET` env and a custom toolset
JSON file are honored; unknown toolset values/names fail closed; permission
checks inside/outside the allowed set; a permission-denied `read-file` call;
the `url-to-query-string-object` object/null shapes; `--allowed-paths`,
`--config`, and `MNM_CONFIG` permission echoing; and missing/malformed config
files exiting with errors.
