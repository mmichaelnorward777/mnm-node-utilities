# MCP Server — Tool Reference & Usage

Companion to [`README.md`](README.md) (install, allowed-paths configuration,
security warnings). This file answers: **which tools does the server expose,
what does each one do, and how do I use them?**

## How tool selection works

The full catalog is 116 descriptors in
[`tools/secondary-all-tools.js`](tools/secondary-all-tools.js)
(moved from the repo root `tools.js` on 2026-12-14; the library's `index.js`
still re-exports it as `getMcpTools`). From that catalog the server registers:

| `--toolset` value / `MNM_TOOLSET` | Registered | Contents |
|---|---|---|
| `primary` (**default**) | **33** | Curated agent set — everything below in [Primary reference](#primary-reference-33-tools-default) |
| `all` | **105** | Full catalog minus the 11 `isSync` variants (always skipped — each has an async counterpart) |
| `<path.json>` | exactly what you list | JSON array of `urlName`s or `{ "tools": [...] }`; unknown names fail the boot |

The 11 `isSync` variants (`readdir-sync`, `read-file-sync`, …) are **never**
registered by any toolset, per the documented host contract.

To list every valid `urlName` from the shell (run from `mcp/`):

```bash
node --input-type=module -e "
import getMcpTools from './tools/secondary-all-tools.js';
import { z } from 'zod';
const noop = new Proxy({}, { get: () => () => undefined });   // handlers never run here
const names = Object.values(getMcpTools(z, noop)).map(t => t.urlName);
console.log([...names].sort().join('\n'));
"
```

That prints the catalog's 108 names. Five more exist only after the callback
registry is initialized at server boot: `register-callback`,
`get-callback-status`, `remove-callback`, `list-callbacks`,
`clear-callback-registry` (plus `moderator`, `wait-for-condition`, and
`debounce`, which the registry replaces with callback-id versions).

## Calling a tool

Any MCP client works (Claude Desktop, IDE extensions, the Inspector — see
README for launch config). Every tool returns the same shape:

- `content[0].text` — JSON string `{"result": ...}` (human-readable channel)
- `structuredContent` — the same object, validated against the tool's declared
  `outputSchema` (machine channel — prefer this)

Example — asking for a timezone offset (primary set):

```json
→ tools/call  { "name": "get-offset-minutes-for-timezone", "arguments": { "timeZone": "UTC" } }
←             { "content": [...], "structuredContent": { "result": 0 } }
```

**Permission failures** are returned as tool errors
(`isError: true`, text `Denied Access Error`) — never as transport errors, and
never as partial results. File tools need `r`/`w`/`d` grants on the target
path; `run-system-command` and `spawn-on-child-process` need an `x` grant on
their `cwd`/file. Grant paths with `--allowed-paths` / `--config` — see
[README.md](README.md#configuration--userallowedpaths).

---

## Primary reference (33 tools — default)

### Date & time (5) — deterministic math only; formatting was judged native-LLM work
| Tool | Arguments | Returns |
|---|---|---|
| `create-tz-schedule-object` | `scheduledDate`, `timeOfDay`, `timeZone` | Full schedule object with ISO strings resolved for the business timezone (DST-safe) |
| `get-offset-minutes-for-timezone` | `timeZone` | Offset minutes vs UTC (`0` for UTC, `-300` for EST) |
| `to-local-business-time-zone` | `date`, `businessTimeZone` | UTC date converted into the business timezone |
| `to-iso-zero-offset` | `input`, `tz` | ISO string with `+00:00` offset, normalized for the given timezone |
| `get-date-range-objects` | `startDate`, `endDate` | Array of month-by-month range objects; direction auto-detected |

### File system (14) — all permission-gated against your grants
| Tool | Arguments | Returns / needs |
|---|---|---|
| `get-user-allowed-paths` | — | Sandbox introspection: every granted path + its permissions |
| `check-dir-path-permissions` | `dirPath`, `permissionType` | `true`/`false` pre-flight check (never throws) |
| `read-file` | `path`, `encoding?` | File content — needs **r** |
| `write-file` | `path`, `content`, `encoding?` | Writes string — needs **w** |
| `file-exists` | `path` | `true`/`false` — needs **r** |
| `get-file-object` | `path`, `encoding?` | `{ name, fileType, parentDir, path, includedFiles? }` — needs **r** |
| `readdir` | `path`, `encoding?` | Directory entries — needs **r** |
| `get-all-files-recursively` | `path`, `excludedFolders?` | Every file in the tree — needs **r** |
| `mkdir` | `path`, `recursive?` (default `true`) | Creates directory — needs **w** |
| `delete-file` | `path` | Deletes one file — needs **d** |
| `delete-dir` | `path`, `recursive?` (default `true`) | Deletes a directory — needs **d** |
| `delete-all-in-dir-path` | `path` | Wipes the *contents* of a directory — needs **d** |
| `get-file-size` | `path` | Bytes (`false` if missing) |
| `get-mime-type` | `file` | MIME type from extension (pure lookup, no fs) |

### Entropy (2) — because a language model fakes randomness
| Tool | Arguments | Returns |
|---|---|---|
| `generate-uuid` | `radix?` (default 16) | Pseudo-unique identifier |
| `get-random-number` | `min?`, `max?` | Integer in `[min, max)` |

### Sandbox execution (2) — need an `x` grant; see docs/node-utils.md for the full security filter chain
| Tool | Arguments | Returns |
|---|---|---|
| `run-system-command` | `command`, `cwd` | `{ statusOk, message, stdout?, stderr? }` — banned binaries (normalized: `git.exe` ≡ `git`), no chaining/redirection, relative args only, PATH-only env, 90 s cap |
| `spawn-on-child-process` | `filePath` | Forks a Node script inside the permission boundary |

### JSON salvage (1)
| Tool | Arguments | Returns |
|---|---|---|
| `parse-validated-json` | `input` | Parsed value, or the original string if malformed — never throws |

### Objects/arrays (4) — deterministic bulk data operations
| Tool | Arguments | Returns |
|---|---|---|
| `deep-merge` | `targetStr`, `sourceStr` (JSON strings) | Deep-merged object |
| `sort-objects-by-prop-name` | `arrStr`, `propName`, `ascending?` | Stable-sorted array |
| `filter-unlisted-objects` | `localObjectsStr`, `allObjectsStr`, `keys?` | Items of "all" not already in "local" (scrape dedupe) |
| `get-all-object-keys` | `arrStr` | Union of keys across all records |

### URL (5) — decomposition/encoding, the #2 silent-LLM-error zone
| Tool | Arguments | Returns |
|---|---|---|
| `url-to-query-string-object` | `urlString`, `trailingSlash?` | `{ queryObject, originalUrl, origin, pathName, queryString, urlWithoutQueryString }` — `null` result for invalid URLs |
| `object-to-query-string` | `obj` (JSON string) | Query string with correct encoding |
| `query-string-to-object` | `queryString` | Parsed object |
| `get-domain` | `url` | Domain, protocol/www stripped |
| `check-sub-domain` | `mainUrl`, `subUrl` | `true`/`false` — **caveat: documented substring matching; lookalike hosts can match. Treat as advisory in allowlist decisions.** |

---

## `--toolset all` — the 72 additional tools

Full argument-level reference for all 105 lives in
[`docs/mcp.md`](../docs/mcp.md); this is the map of what you *gain* beyond
primary and what to watch:

| Group | Adds | Highlights / cautions |
|---|---|---|
| Date | 22 | All the formatters/getters (`date-time-object`, `formatted-date`, `fix-time-str`, month walkers…) and the forward/backward range variants |
| File system | 20 | Bulk sub-cases (`delete-all-files-in-dir-path`, `delete-all-empty-*`), emptiness checks (quirk: unreadable → `true`), `mime-types` whole-table dump, path helpers (`base-name`, `get-parent-dir`, `get-file-ext`), extra listing variants |
| General | 8 | `enumerate`, `slow-down`, `replace-with-forward-slash`, `get-numeric-value`, `get-validated-string-value` — plus `debounce` (callback-subsystem) |
| Node | 1 | `get-app-data-dir-path` |
| JSON | 1 | `create-json-file-object` — ⚠️ over MCP this returns method-bearing objects that **don't serialize**; effectively non-callable remotely, kept for host parity |
| Objects | 8 | `assign-props`, `sort-objects-by-date`, `is-object-in-array`/`is-object-unique`, dot-notation pair, `shuffle-arr`, `object-compare`, `object-to-string` |
| String | 6 | `to-url`, `to-capitalize`, `to-capitalize-all`, `to-normal-string`, `get-initials`, `to-camel-case` |
| URL | 3 | `url-constructor`, `object-to-dot-notation`, `dot-notation-to-object` |
| **Callback subsystem** | **8** | `register-callback`, `get-callback-status`, `remove-callback`, `list-callbacks`, `clear-callback-registry` + `moderator`, `wait-for-condition`, `debounce`. ⚠️ **`register-callback` accepts arbitrary function code** — genuinely powerful (chunk-process large datasets server-side without piping them through model context), genuinely sharp. Excluded from `primary` by design; opt in only in trusted deployments |

## Custom toolsets

To ship something between `primary` and `all`, write a JSON file of
`urlName`s (discovered from the command above or `docs/mcp.md`):

```json
{
  "tools": [
    "read-file", "write-file", "readdir", "get-all-files-recursively",
    "url-to-query-string-object", "get-domain", "check-sub-domain",
    "filter-unlisted-objects", "generate-uuid"
  ]
}
```

```bash
node server.js --config ./allowed-paths.json --toolset ./scraper-toolset.json
```

Everything in the file must exist in the catalog and be registrable
(`isSync` variants are rejected) — otherwise the server refuses to start
rather than serving a surface silently different from the one you wrote.

## Editing the curated set

`primary` is not sacred: it's a plain exported array in
[`tools/primary-reduced.js`](tools/primary-reduced.js) with the selection
rationale in comments. Add/remove `urlName`s there to shape the default for
your deployments; the smoke test asserts the default set *equals* the array,
so it stays honest automatically.
