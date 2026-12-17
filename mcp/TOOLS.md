# MCP Server — Tool Reference & Usage

Companion to [`README.md`](README.md) (install, allowed-paths configuration,
security warnings). This file answers: **which tools does the server expose,
what does each one do, and how do I use them?**

## How tool selection works

The full catalog is 119 descriptors in
[`tools/secondary-all-tools.js`](tools/secondary-all-tools.js)
(moved from the repo root `tools.js` on 2026-12-14; the library's `index.js`
still re-exports it as `getMcpTools`). From that catalog the server registers:

| `--toolset` value / `MNM_TOOLSET` | Registered | Contents |
|---|---|---|
| `primary` (**default**) | **37** | Curated agent set — everything below in [Primary reference](#primary-reference-37-tools-default) |
| `all` | **115** | Full catalog plus the 8 callback-registry tools, minus the 12 `isSync` variants (always skipped — each has an async counterpart) |
| `<path.json>` | exactly what you list | JSON array of `urlName`s or `{ "tools": [...] }`; unknown names fail the boot |

The 12 `isSync` variants (`readdir-sync`, `read-file-sync`, `append-file-sync`, …)
are **never** registered by any toolset, per the documented host contract.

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

That prints the catalog's 119 names. Eight more appear only after the callback
registry is initialized at server boot: `register-callback`,
`get-callback-status`, `remove-callback`, `list-callbacks`,
`clear-callback-registry`, plus callback-id versions of `moderator`,
`wait-for-condition`, and `debounce` (the raw-function catalog entries were
removed on 2026-12-16 — functions cannot cross the MCP wire, so the callback
registry is the only honest way to expose these three).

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
path; `run-system-command` (and `spawn-on-child-process`, in toolsets that
include it) need an `x` grant on their `cwd`/file; `git-read-only` needs `r`
on its `cwd`. Grant paths with `--allowed-paths` / `--config` — see
[README.md](README.md#configuration--userallowedpaths). `fetch-url` is gated
by the separate [network allowlist](README.md#configuration--network-gating-fetch-url).

---

## Primary reference (37 tools — default)

### Date & time (5) — deterministic math only; formatting was judged native-LLM work
| Tool | Arguments | Returns |
|---|---|---|
| `create-tz-schedule-object` | `scheduledDate`, `timeOfDay`, `timeZone` | Full schedule object with ISO strings resolved for the business timezone (DST-safe) |
| `get-offset-minutes-for-timezone` | `timeZone` | Offset minutes vs UTC (`0` for UTC, `-300` for EST) |
| `to-local-business-time-zone` | `date`, `businessTimeZone` | UTC date converted into the business timezone |
| `to-iso-zero-offset` | `input`, `tz` | ISO string with `+00:00` offset, normalized for the given timezone |
| `get-date-range-objects` | `startDate`, `endDate` | Array of month-by-month range objects; direction auto-detected |

### File system (17) — all permission-gated against your grants
| Tool | Arguments | Returns / needs |
|---|---|---|
| `get-user-allowed-paths` | — | Sandbox introspection: every granted path + its permissions |
| `check-dir-path-permissions` | `dirPath`, `permissionType` | `true`/`false` pre-flight check (never throws) |
| `read-file` | `path`, `encoding?` | File content — needs **r** |
| `write-file` | `path`, `content`, `encoding?` | Writes string — needs **w** |
| `append-file` | `path`, `content`, `encoding?` | Appends string (JSONL-friendly, no read-modify-write) — needs **w** |
| `search-in-files` | `path`, `pattern` (regex), `filePattern?` (glob), `caseSensitive?`, `contextLines?`, `maxMatches?` (200), `maxPerFile?` (50), `excludedDirs?` | `{ matches: [{ file, line, text, context? }], truncated, filesScanned }`; `file` root-relative, forward slashes; binary files skipped — needs **r** |
| `find-files-by-pattern` | `root`, `pattern` (glob: `*`, `?`, `**`; no braces), `excludedDirs?`, `maxResults?` (1000) | `{ matches: [root-relative sorted paths], truncated }` — bare pattern matches base names at any depth — needs **r** |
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
| `generate-uuid` | `radix?` (pseudo mode only, default 16), `algorithm?` (`"rfc4122"` default — real crypto-random UUIDv4; `"pseudo"` = legacy time-seeded, opt-in) | RFC-4122 v4 UUID by default |
| `get-random-number` | `min?`, `max?` | Integer in `[min, max)` — CSPRNG-backed (`crypto.randomInt`) for integer bounds |

### Sandbox execution (1) — needs an `x` grant; see docs/node-utils.md for the full security filter chain
| Tool | Arguments | Returns |
|---|---|---|
| `run-system-command` | `command`, `cwd` | `{ statusOk, message, stdout?, stderr? }` — banned binaries (normalized: `git.exe` ≡ `git`), banned override flags bare **and** value-attached (`--prefix=x`), no chaining/redirection, relative args only, PATH-only env, 90 s cap |

> `spawn-on-child-process` was demoted out of `primary` on 2026-12-16:
> `fork()` with no tracked children and no kill path is a zombie factory over
> MCP. Opt in via `--toolset all` or a custom toolset when that's intended.

### Hash (1) — digest work an LLM cannot compute
| Tool | Arguments | Returns |
|---|---|---|
| `hash-file` | `path`, `algorithm?` (`sha256` default; `sha512`/`sha1`/`md5`), `outputEncoding?` (`hex` default / `base64`) | Streaming digest (file never loaded whole) — needs **r** |

### Git (1) — repo visibility without the write vectors
| Tool | Arguments | Returns |
|---|---|---|
| `git-read-only` | `cwd`, `subcommand` (`status`/`log`/`diff`/`show`/`blame`/`ls-files`/`rev-parse`/`describe`), `args?`, `timeoutMs?` | `{ statusOk, exitCode, message, stdout, stderr, truncated }` — shell-free spawn, pager/ext-helpers unreachable, `GIT_*` env stripped; blocked vectors resolve `statusOk: false` — needs **r** on `cwd` |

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

## `--toolset all` — the 78 additional tools

Full argument-level reference for all 115 lives in
[`docs/mcp.md`](../docs/mcp.md); this is the map of what you *gain* beyond
primary and what to watch:

| Group | Adds | Highlights / cautions |
|---|---|---|
| Date | 22 | All the formatters/getters (`date-time-object`, `formatted-date`, `fix-time-str`, month walkers…) and the forward/backward range variants |
| File system | 20 | Bulk sub-cases (`delete-all-files-in-dir-path`, `delete-all-empty-*`), emptiness checks (quirk: unreadable → `true`), `mime-types` whole-table dump, path helpers (`base-name`, `get-parent-dir`, `get-file-ext`), `get-app-data-dir-path`, extra listing variants |
| General | 8 | `enumerate`, `slow-down`, `replace-with-forward-slash`, `get-numeric-value`, `get-validated-string-value` — plus the callback-id `moderator`, `wait-for-condition`, `debounce` (see the callback subsystem row) |
| Node | 1 | `spawn-on-child-process` — demoted from primary 2026-12-16 (untracked forks, no kill path); opt in only where intended |
| Objects | 8 | `assign-props`, `sort-objects-by-date`, `is-object-in-array`/`is-object-unique`, dot-notation pair, `shuffle-arr`, `object-compare`, `object-to-string` |
| String | 9 | `to-url`, `to-capitalize`, `to-capitalize-all`, `to-normal-string`, `get-initials`, `to-camel-case` + `parse-csv` (RFC-4180 state machine, `{ rows, truncated }`), `base64-encode`, `base64-decode` (strict input validation) |
| URL | 3 | `url-constructor`, `object-to-dot-notation`, `dot-notation-to-object` |
| Hash | 1 | `hash-string` (`hash-file` is primary; string hashing needs no permission gate) |
| Network | 1 | `fetch-url` — ⚠️ **double-gated**: also requires the `networkAllowedHosts` config (`--allowed-hosts`); with no grants it denies every request. Fail-closed host allowlist + SSRF controls: [`docs/network-utils.md`](../docs/network-utils.md) |
| **Callback subsystem** | **5** (+3 in General) | `register-callback`, `get-callback-status`, `remove-callback`, `list-callbacks`, `clear-callback-registry`. ⚠️ **`register-callback` accepts arbitrary function code** — genuinely powerful (chunk-process large datasets server-side without piping them through model context), genuinely sharp. Excluded from `primary` by design; opt in only in trusted deployments |

> Removed from the catalog on 2026-12-16: `create-json-file-object` — over MCP
> it returned method-bearing objects that don't serialize (effectively
> non-callable remotely). The library-level `createJsonFileObject` remains for
> in-process hosts.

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
