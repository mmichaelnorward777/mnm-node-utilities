# MCP Server — Tool Reference & Usage

Companion to [`README.md`](README.md) (install, allowed-paths configuration,
security warnings). This file answers: **which tools does the server expose,
what does each one do, and how do I use them?**

## How tool selection works

The full catalog is 169 descriptors in
[`tools/secondary-all-tools.js`](tools/secondary-all-tools.js)
(moved from the repo root `tools.js` on 2026-12-14; the library's `index.js`
still re-exports it as `getMcpTools`). From that catalog the server registers:

| `--toolset` value / `MNM_TOOLSET` | Registered | Contents |
|---|---|---|
| `primary` (**default**) | **53** | Curated agent set — everything below in [Primary reference](#primary-reference-53-tools-default) |
| `all` | **165** | Full catalog plus the 8 callback-registry tools, minus the 12 `isSync` variants (always skipped — each has an async counterpart) |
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

That prints the catalog's 169 names. Eight more appear only after the callback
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

### Tool annotations (auto-allow vs. prompt)

Every registered tool publishes standard MCP `annotations`
(`readOnlyHint` / `destructiveHint` / `idempotentHint` / `openWorldHint`), so a
compliant client can **auto-allow read-only tools and prompt only on mutating or
code-executing ones** — the classification your hardening already implies, made
machine-readable. It lives in one auditable table,
[`tools/tool-annotations.js`](tools/tool-annotations.js):

| Class | Examples | readOnly | destructive | openWorld |
|---|---|:---:|:---:|:---:|
| Pure compute / fs reads | `date-*`, `url-*`, `object-*`, `hash-*`, `strip-html`, `read-file`, `search-in-files`, `git-read-only` | ✓ | — | — |
| Network (gated) | `fetch-url` | ✓ | — | ✓ |
| fs mutations | `write-file`, `append-file`, `delete-*`, `mkdir`, `create-dir-path` | — | ✓ | — |
| Local exec | `run-system-command`, `spawn-on-child-process` | — | ✓ | ✓ |
| Callback registry (opt-in) | `register-callback`/`debounce` → ✓✓✓; `moderator`/`wait-for-condition` → run code (openWorld, non-destructive); `remove-callback`/`clear-callback-registry` → destructive | | | |

(`idempotentHint` is published only on non-read-only tools, always `false` — we
under-claim so no client auto-retries a mutation. `openWorldHint` is omitted when
false to keep `tools/list` lean.) A descriptor may override the table by setting
`metadata.annotations`. **When you add a new fs-mutating tool, add it to
`DESTRUCTIVE_FS`** or it falls through to `readOnlyHint: true`; the smoke test
guards the load-bearing names.

### Resources + progress notifications (missions #6b/6c)

The server also exposes **MCP resources** (browsable without a tool call):
`mnm://allowed-paths` (active grants), `mnm://config` (versions / transport /
toolset / network posture, secret-free), and `mnm://tree/{path}` — a
permission-gated tree where `{path}` is `encodeURIComponent(absolute dir)`;
`resources/list` advertises only read-granted roots and reads re-check the
grant. Long operations (`search-in-files`, `get-all-files-recursively`, the
five `delete-all-*`) stream standard `notifications/progress` on the client's
progress token — first report immediate, then a 200 ms throttle, best-effort.

---

---

## Primary reference (53 tools — default)

### Date & time (8) — deterministic math only; formatting was judged native-LLM work
| Tool | Arguments | Returns |
|---|---|---|
| `create-tz-schedule-object` | `scheduledDate`, `timeOfDay`, `timeZone` | Full schedule object with ISO strings resolved for the business timezone (DST-safe) |
| `get-offset-minutes-for-timezone` | `timeZone` | Offset minutes vs UTC (`0` for UTC, `-300` for EST) |
| `to-local-business-time-zone` | `date`, `businessTimeZone` | UTC date converted into the business timezone |
| `to-iso-zero-offset` | `input`, `tz` | ISO string with `+00:00` offset, normalized for the given timezone |
| `get-date-range-objects` | `startDate`, `endDate` | Array of month-by-month range objects; direction auto-detected |
| `add-subtract-date` | `date?`, `amount`, `unit`, `timeZone?` | DST-safe arithmetic (wall-clock calendar units, clamped months) → `{ statusOk, iso, epochMs, local, timeOfDayExisted }` |
| `add-business-days` | `date?`, `days`, `holidays?`, `timeZone?` | Signed Mon–Fri shift skipping weekends/holidays, keeps time of day |
| `next-runs` | `expression`, `timeZone?`, `count?` (5), `after?` | Up to 1000 cron fire times — gap labels never fire, fall-back fires once |

### File system (18) — all permission-gated against your grants
| Tool | Arguments | Returns / needs |
|---|---|---|
| `get-user-allowed-paths` | — | Sandbox introspection: every granted path + its permissions |
| `check-dir-path-permissions` | `dirPath`, `permissionType` | `true`/`false` pre-flight check (never throws) |
| `read-file` | `path`, `encoding?` | File content — needs **r** |
| `write-file` | `path`, `content`, `encoding?` | Writes string — needs **w** |
| `append-file` | `path`, `content`, `encoding?` | Appends string (JSONL-friendly, no read-modify-write) — needs **w** |
| `search-in-files` | `path`, `pattern` (regex), `filePattern?` (glob), `caseSensitive?`, `contextLines?`, `maxMatches?` (200), `maxPerFile?` (50), `excludedDirs?`, `cursor?` | `{ matches: [{ file, line, text, context? }], truncated, filesScanned, nextCursor? }`; `file` root-relative, forward slashes; binary files skipped; `cursor:"start"` + follow `nextCursor` to page past the cap (walk-order pages, clean termination; omit for legacy capped output); progress-token calls stream `notifications/progress` — needs **r** |
| `find-files-by-pattern` | `root`, `pattern` (glob: `*`, `?`, `**`; no braces), `excludedDirs?`, `maxResults?` (1000), `cursor?` | `{ matches: [root-relative paths], truncated, nextCursor? }` — bare pattern matches base names at any depth; sorted without `cursor`, walk-order pages with it (see `search-in-files` for the cursor flow) — needs **r** |
| `tree` | `root`, `depth?`, `includeFiles?`, `includeSizes?`, `excludedDirs?`, `maxEntries?` (1000) | Nested dirs-first tree, root-relative slash paths, fail-safe caps (`truncated`) — symlinks skipped — needs **r** |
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
| `generate-uuid` | `radix?` (integer 2–36, pseudo mode only, default 16), `algorithm?` (`"rfc4122"` default — real crypto-random UUIDv4; `"pseudo"` = legacy time-seeded, opt-in) | RFC-4122 v4 UUID by default |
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

### Statistics (2) — arithmetic an LLM miscomputes
- `statistics` — count/min/max/mean/median/mode/variance/stdDev over a numeric array (population, or `sample: true`).
- `shannon-entropy` — bits per symbol; a deterministic "is this random / a secret?" signal.

### Data shaping (4) — relational/grouping ops wrong at scale
- `group-by` — group objects by a field.
- `aggregate` — group + reduce (`sum`/`avg`/`min`/`max`/`count`).
- `join` — relational inner/left join on a key.
- `compact` — recursively prune nulls/empties (also a context-saver).

### Semver (2) — range/prerelease precedence silent-error zone
- `compare-versions` — canonical semver precedence (`-alpha < -alpha.1 < -beta < release`, build ignored) → `-1|0|1`.
- `satisfies-range` — node-semver ranges: `^ ~ > >= < <= =`, x-ranges, AND-by-space, `||`, hyphen `A - B`; prereleases only match via same-tuple comparators.

### Text (1) — deterministic markup stripping
- `strip-html` — best-effort plain-text extraction from HTML (drops comments/script/style, keeps `<title>`, blocks→newlines, `<li>`→bullets, entity decode). Regex-based, explicitly NOT a parser; the case `fetch-url` returns raw HTML by default.

### Number (1) — Intl rules a model mis-groups
- `format-number` — locale-aware formatting via `Intl.NumberFormat`: decimal/percent/currency/unit, compact notation, fraction/grouping control → `{ statusOk, formatted, number, locale }`; bad options are `statusOk:false`, never a throw.

### Table (1) — CSV the quoting gets right
- `to-csv` — objects/arrays → RFC-4180 CSV, `parse-csv`'s exact inverse (quote only when needed, doubled internal quotes; custom delimiter/escape round-trips). `to-markdown-table`/`format-table` are secondary.

### Color (1) — WCAG math not reliably computable
- `contrast-ratio` — WCAG 2.x contrast ratio + luminances + AA/AAA normal/large pass flags (`#767676` on white = 4.54). `color-convert` is secondary.

*(percentile, linear-regression, moving-average, histogram-bins, bucket-time-series,
count-by, unique-by, partition, chunk, flatten, pick, omit, rename-keys, plus the
semver `parse-version`/`coerce-version`/`increment-version`, are the secondary
stats/data/semver tools; mission #11's secondary set adds the six codec tools,
`extract-regex-all`, `parse-number`, `to-markdown-table`, `format-table`,
`color-convert`, and `decode-jwt` — all available with `--toolset all`.)*

## `--toolset all` — the 112 additional tools

Full argument-level reference for all 165 lives in
[`docs/mcp.md`](../docs/mcp.md); this is the map of what you *gain* beyond
primary and what to watch:

| Group | Adds | Highlights / cautions |
|---|---|---|
| Date | 28 | All the formatters/getters (`date-time-object`, `formatted-date`, `fix-time-str`, month walkers…), the forward/backward range variants, plus the secondary arithmetic/cron pair-mates (`dates-between`, `parse-cron`, `start-of-week`/`end-of-week`, `start-of-month`/`end-of-month`) |
| File system | 20 | Bulk sub-cases (`delete-all-files-in-dir-path`, `delete-all-empty-*`), emptiness checks (quirk: unreadable → `true`), `mime-types` whole-table dump, path helpers (`base-name`, `get-parent-dir`, `get-file-ext`), `get-app-data-dir-path`, extra listing variants |
| General | 8 | `enumerate`, `slow-down`, `replace-with-forward-slash`, `get-numeric-value`, `get-validated-string-value` — plus the callback-id `moderator`, `wait-for-condition`, `debounce` (see the callback subsystem row) |
| Node | 1 | `spawn-on-child-process` — demoted from primary 2026-12-16 (untracked forks, no kill path); opt in only where intended |
| Objects | 8 | `assign-props`, `sort-objects-by-date`, `is-object-in-array`/`is-object-unique`, dot-notation pair, `shuffle-arr`, `object-compare`, `object-to-string` |
| String | 16 | `to-url`, `to-capitalize`, `to-capitalize-all`, `to-normal-string`, `get-initials`, `to-camel-case` + `parse-csv` (RFC-4180 state machine, `{ rows, truncated }`), `base64-encode`, `base64-decode` (strict input validation), + mission #11 codecs `base64-url-encode/-decode`, `hex-encode/-decode`, `base32-encode/-decode` (all strict) and `extract-regex-all` (match + captures + named groups; bad pattern → `error` field) |
| URL | 3 | `url-constructor`, `object-to-dot-notation`, `dot-notation-to-object` |
| Hash | 1 | `hash-string` (`hash-file` is primary; string hashing needs no permission gate) |
| Network | 1 | `fetch-url` — ⚠️ **double-gated**: also requires the `networkAllowedHosts` config (`--allowed-hosts`); with no grants it denies every request. Fail-closed host allowlist + SSRF controls; `extractText:true` swaps an HTML body for `strip-html` text: [`docs/network-utils.md`](../docs/network-utils.md) |
| Semver | 3 | `parse-version`, `coerce-version`, `increment-version` — the library pair-mates of the two primary range tools; contracts in [`docs/semver-utils.md`](../docs/semver-utils.md) |
| Number | 1 | `parse-number` (the `format-number` inverse: locale separators, sign, scientific; percent/currency text REJECTED): [`docs/number-utils.md`](../docs/number-utils.md) |
| Table | 2 | `to-markdown-table` (GFM pipes escaped, newlines→`<br>`), `format-table` (monospace-aligned, `maxWidth` clip): [`docs/table-utils.md`](../docs/table-utils.md) |
| Color | 1 | `color-convert` (hex↔rgb↔hsl, alpha-bearing hex, clamp, never-throw): [`docs/color-utils.md`](../docs/color-utils.md) |
| JWT | 1 | `decode-jwt` — **decode-only** (header/payload/claims + `unverified:true` flag); NO verification, NO secrets — result explicitly says so: [`docs/jwt-utils.md`](../docs/jwt-utils.md) |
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
