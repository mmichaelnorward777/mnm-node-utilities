# Current Agenda — mnm-node-utilities

> The single source of truth for this repo's state. If the user says "continue" / "keep going" / "what's next", read THIS file, resume the top item in **Pending / Next Missions**, then follow the Permanent Rules below. Started 2026-12-14.

## 🔒 PERMANENT RULES (apply in EVERY session, no exceptions)
1. **Read this file first** at the start of every session (plus `C:\Users\Michael Norward\.config\kilo\rules\AGENTS.md`). It tells you what was done, what failed, and what to do next.
2. **Use the Codebase Map below** to learn what the codebase is. Verify it against the actual tree; if files were added/removed/renamed, **update the map** in this file.
3. **Log everything per session** in the Session Log at the bottom — append a new dated block (template provided) covering: **Accomplished**, **Pending handed off**, **Failed/abandoned** (including things attempted but not working — never hide failures), and **Test run results** (numbers). Newest entries at the TOP of the log. Never delete or rewrite history blocks.
4. **Keep Pending / Next Missions current**: when you complete a mission, remove it from the queue and make sure its completion is recorded in your session log entry; add newly discovered tasks there (with the `mcp/` standalone-server mission's format as a model: goal + constraints + design + verification).
5. **Run the test suites** you touched (`npm run test-<suite>`) and record the pass/fail counts in your session log. A mission is not "done" until tests are green (or the failure is logged).
6. **No git state-changing commands** (commit/push/merge/etc.) — per AGENTS.md. Changes stay uncommitted for the user to review.
7. **Update docs with code**: every module change updates its `docs/*.md` (and the mirrored section in `README.md` when present).

## Codebase Map (file → purpose)
| Path | Purpose |
|---|---|
| `index.js` | Entry: default `getUtilities(config)` factory (wires all modules), named exports `getMcpTools`, `initializeCallbackRegistry`. `config.userAllowedPaths` drives fs permissions. |
| `file-system-utils.js` | Permission-enforced `fs`/`path` wrapper. Builds the `userFileSystemPermissions` Map from `userAllowedPaths` ("rwdx" letters). Bulk ops, MIME table, `createDirPath`. Throws `Denied Access Error` on violation. |
| `general-utils.js` | `generateUuid`, `waitForCondition` (bounded, async-cond aware), `moderator`, `slowDown`, `enumerate`, `getRandomNumber` (`[min,max)`), `replaceWithForwardSlash`, `debounce`, `getNumericValue`, `getValidatedStringValue`. |
| `date-utils.js` | Dates/times: parsing (`getDateTimeObject`), `dateTimeObject`, elapsed, timezone offsets & business-TZ helpers, `createTzScheduleObject`, month/date-range generators. |
| `string-utils.js` | `toUrl`, `toCapitalize` (lowercases rest), `toCapitalizeAll`, `toNormalString`, `getInitials`, `toCamelCase`. |
| `url-utils.js` | `urlConstructor`, `objectToQueryString`/`queryStringToObject` (bracket syntax), `urlToQueryStringObject`, `objectToDotNotation`/`dotNotationToObject`, `getDomain`, `checkSubDomain`. |
| `json-utils.js` | `parseValidatedJSON`; `createJsonFileObject` → `JsonFile` (`getSavedData`/`addData`/`clearData`). |
| `objects-array-utils.js` | `getValidatedPropValues`, `isObjectInArray`/`isObjectUnique`, `getAllObjectKeys`, sorts, `objectToString`, `filterUnlistedObjects`, `shuffleArr`, `objectCompare`, `assignProps`, `deepMerge`. |
| `node-utils.js` | `spawnOnChildProcess` (fork + execute-permission), `getAppDataDirPath` (APPDATA on win), `runSystemCommand` (realpath + permission gate, chain/binary/flag/bounds filters, **character whitelist**, env stripped to PATH, 90s timeout). |
| `tools.js` | `getMcpTools(z, utils)` → ~90 MCP tool descriptors `{urlName,title,description,inputSchema,outputSchema,metadata.group,handler,isSync?}`. **Host injects zod as `z`.** Schemas = published intent. |
| `callbacks-registry.js` | `initializeCallbackRegistry(utils, mcpTools, z)`: adds 5 registry tools (register/get/remove/list/clear) + rewires `moderator`/`debounce`/`waitForCondition` to callback IDs. |
| `helpers/error-handler.js` | Trivial `JSON.stringify` error wrapper. |
| `helpers/get-safe-writable-paths.js` | Auto-detects safe writable paths (home, appdata, secondary drives, volumes) — used when `userAllowedPaths` is empty; results get `rwdx`. |
| `docs/*.md` | Per-module API docs; `docs/mcp.md` = MCP tool catalog + host contract. `README.md` mirrors module docs. |
| `test/` | Per-suite scripts using `test/test-runner.js`; run via `npm run test-date|test-file-system|test-general-utils|test-json-utils|test-node-utils|test-objects-array-utils|test-string-utils|test-url-utils`. Scratch dirs under `test/sample-directory/`. |
| `development/` | **Unused WIP** (its README says so): `classes/event`, `classes/process`, `miscs/get-geo-tz.js` — needs external deps (luxon, geo-tz, Playwright), broken imports. Out of scope. |
| `node-utils-old.js` | Archived predecessor, not imported. |
| `current-agenda.md` | This file — session state, rules, map, log. |
| `mcp/` | (TO CREATE — see mission below) Standalone MCP server; owns all MCP deps (`@modelcontextprotocol/sdk`, `zod`) in its own `package.json`. |

## Pending / Next Missions

### 1. (PENDING, user-requested 2026-12-14) — Standalone MCP server in `mcp/`

Goal: keep this repo a clean zero-dependency library, but add a self-contained **standalone MCP server** so it can also run directly (e.g. `node mcp/server.js` / `npx` from the `mcp` folder) instead of only being mounted by an external host.

Hard requirements from the user:
1. All new server code lives in a new top-level **`mcp/`** folder.
2. **All MCP-specific dependencies are installed in that folder only** (`mcp/package.json` owns them). The root `package.json` must remain dependency-free.
3. The library (`index.js`, `tools.js`, `callbacks-registry.js`) stays the source of truth — do NOT duplicate tool logic; the server just hosts it.

Planned design:
- `mcp/package.json`: `"type": "module"`, deps: `@modelcontextprotocol/sdk` + `zod` (install with `npm install` run **from inside `mcp/`**). Add a `"start"` script and a `bin` entry.
- `mcp/server.js` (stdio transport):
  - Import the library via a relative path (`../index.js`) — works without publishing; alternatively declare the root as a `"mnm-node-utilities": "file:.."` dependency.
  - Build `utils = getUtilities(config)` and `tools = getMcpTools(z, utils)` using **mcp folder's zod instance**, then `initializeCallbackRegistry(utils, tools, z)`.
  - Register every descriptor: tool name = `urlName`, with `title`, `description`, `inputSchema`, `outputSchema`; wrap each `handler(args)` result into `{ content, structuredContent }` so outputSchema validation passes (handlers return `{ content: [...] }` with JSON text — map `structuredContent` from the parsed JSON so it matches the declared outputSchema).
  - Respect `metadata.group` and the `isSync` flag (purely informational — keep dispatch behavior identical to the host contract in `docs/mcp.md`).
- Configuration: `userAllowedPaths` must be supplied externally — support `--allowed-paths <json>` CLI arg and/or `MNM_ALLOWED_PATHS` env var (JSON array of `{ path, permissions }` as documented in `index.js`); fall back to the library's auto-safe-paths when omitted (document this loudly — it grants `rwdx` to detected writable locations).
- Do not change library runtime behavior while wiring; if a library fix is needed (e.g. handler result normalization), make it in the library + update its docs/tests as in the audit round.
- Verify with `npx @modelcontextprotocol/inspector node mcp/server.js` (or equivalent client): list tools, call `date-time-object`, `check-dir-path-permissions`, register→list→clear callbacks, and one permission-denied case.
- Docs: add an `mcp/README.md` (run instructions, config formats, security warning about the auto-safe-paths default) and link it from root `README.md` + `docs/mcp.md`.

Known gotchas to carry over:
- `getMcpTools`/`initializeCallbackRegistry` take `z` as a parameter — inject zod there, nothing else needs zod.
- Zod versions differ in how MCP SDK consumes schemas (v3 shape objects vs v4 JSON Schema) — pick what the installed `@modelcontextprotocol/sdk` expects; test one tool's schema round-trip first.
- Keep the root package publishable: ensure npm pack on root still excludes `mcp/` or at least adds no deps (check `.gitignore`/`files` field as needed).

### 2. (PENDING) — Housekeeping from the 2026-12-14 audit
- All audit changes are **uncommitted**; suggest `/review uncommitted`, then let the user commit.
- Consider `package.json` version bump (e.g. 3.3.0 — intentional behavior changes: `getRandomNumber` range, bulk-delete `recursive` defaults, `getAppDataDirPath` on Windows).

---

## SESSION LOG (append new dated entries at the TOP; never delete history)

### 2026-12-14 — Full audit & fix round + agenda/rules creation
**Accomplished**
- Read every source module, test, and doc; fixed bugs by *intent* (docs + published MCP schemas as source of truth); updated docs + README mirrors; modified tests only where they encoded old behavior; created `current-agenda.md`; added permanent rules + codebase map (this structure) at user's request.

**Ground rules applied (from user + AGENTS.md)**
- No git state-changing commands. Tests may be modified if they encode buggy behavior. `docs/*.md` + README updated for every module change. node-utils fixed LAST ✅.

**Fix log**

#### helpers/get-safe-writable-paths.js
- Removed stray `[1];` footnote artifact after the Windows APPDATA assignment.

#### file-system-utils.js
- **Security: `isPathContained` prefix bug** — plain `startsWith` let `F:/foobar` satisfy a grant for `F:/foo`. Now requires exact match or child-of (`root + separator`); also case-insensitive on Windows.
- `setUserFsPermissions`: object entries with a missing `permissions` field no longer crash (`TypeError`); stale "defaults to read only" comment corrected (auto safe-paths get `rwdx`).
- `deleteFileSync` failure status `"false"` → `"failed"` (per its own doc).
- `deleteAllInDirPath`: fixed `TypeError` crash (`finalResult.push` on an object) — error messages from both passes are now merged into `errorMessages`; failure condition corrected to *either* pass failing (was *both* failing → false "success").
- `deleteAllFilesInDirPath` / `deleteAllEmptyFilesInDirectory` / `deleteAllEmptyDirsInDirectory`: nested subdirectory failures are propagated so the top-level result can't be a false success; explicit `recursive = false` defaults (matches MCP schema; recursion is opt-in for bulk deletes). Internal `deleteAllInDirPath` still passes `true`.
- `mimeTypes`: removed duplicate keys (`mid`, `midi`, `xml`, `3gp`, `3g2` each appeared twice; the second copy silently overwrote the standard value, e.g. `getMimeType("a.mid")` returned the nonstandard `audio/x-midi` and `getFileExtensionsByMimeType("audio/midi")` returned `[]`).
- `getAllFilesRecursively`/`Sync`: `excludedFolders` now propagates into recursive calls (was top-level only).
- `mkdir` verification uses `fs.existsSync` directly (a write-only grant no longer trips the read-permission check inside `fileExists`).

#### date-utils.js
- `dateTimeObject().getCurrentTime()` 12-hour bug: noon showed `12:xx AM` and midnight showed `00:xx`. Now midnight = `12 AM`, noon = `12 PM` (consistent with `getFormattedTime`).
- `formattedDate` now accepts date strings (parsed via `getDateTimeObject`) — previously it crashed when the MCP handler forwarded a string (`getFullYear` on a string).
- `getDateTimeObject`: removed dead/unreachable branch; string test now explicitly `typeof "string"`.
- `getNumberOfDaysOfMonth`: DST-safe (`new Date(y, m + 1, 0).getDate()`), replacing fragile ms-subtraction.

#### general-utils.js
- `waitForCondition`: had **no timeout** (polled forever) despite the MCP schema documenting `timeout` (default 30000). Now bounded, resolves `{ status: "success" | "timed out" }`.
- `waitForCondition`: async condition callbacks now supported (Promises awaited; overlapping ticks guarded). Previously an async condition (the norm in the callback-registry flow) returned a truthy Promise → instant false "success".
- `getRandomNumber(initialIndex, limit)` → `getRandomNumber(min, max)` with true `[min, max)` semantics per the published MCP schema (old code returned `[min, min+max)`).
- `moderator` now resolves `{ status: "success" }` (its MCP output schema promised it; previously `undefined`).

#### callbacks-registry.js (MCP handlers)
- `get-callback-status`: `registered` was hardcoded `true`; now reflects the registry.
- `debounce`: previously returned a function through `JSON.stringify` (vanished → `{}` vs schema). Now stores the debounced wrapper back under the same id and returns `{ status: "debounced"|"failed", fnId, delay }`.
- `wait-for-condition`: declared `timeout` input is now actually forwarded.

#### json-utils.js
- Removed a stray `console.log` of the write result from the `JsonFile` constructor.
- `addData` accepts a single item or an array (non-arrays wrapped); previously a single object threw "data is not iterable".
- `getSavedData` returns `null` on unreadable file instead of throwing `JSON.parse(undefined)`.

#### objects-array-utils.js
- `isObjectUnique`: was "must differ on *every* key" (too strict — treated `{id:2,name:'J'}` as a match for `{id:1,name:'J'}`). Now the documented negation of `isObjectInArray`: no array item matches on all compared keys. (Multi-key case only; existing tests unaffected.)
- `assignProps`: `null` is now a leaf (was turned into `{}`); missing containers initialize with the source's type (`[]` for arrays instead of `{}`).

#### url-utils.js
- `urlToQueryStringObject`: removed dead line (reassigning `urlPath` from itself via `replace(origin, ...)`). Behavior unchanged.

#### node-utils.js (done last, per user)
- `runSystemCommand` DEP0190 + injection hole: `spawn(cmd, args, {shell:true})` concatenated unescaped args on Windows, so `echo hi > out.txt` became a real redirection past the sanitizer. Added a strict **character whitelist** (`A-Za-z0-9._-/\,:+@~`) for the command and all args (excludes `> < & | % " '` etc.), then pass a single pre-joined string on Windows (kills DEP0190); Unix still spawns args verbatim without a shell.
- `getAppDataDirPath` (win32): `LOCALAPPDATA` → `APPDATA`/Roaming to match the published MCP tool contract (and the safe-paths helper). Module doc said LOCALAPPDATA — doc updated to the published intent.
- `spawnOnChildProcess` unchanged (works as documented).

#### tools.js (MCP layer — schema/handler truthfulness)
- `enumerate` handler: raw text (violated its `{result}` schema) → now JSON-wrapped.
- `slowDown` output schema `z.null()` → `z.any()` (returns no value).
- `urlToQueryStringObject` output schema described `{path, query, protocol, host, hostname}` — replaced with the actual return shape.
- `getFileObject` output schema was `z.boolean()` → proper object schema.
- `createDateRangeObject.nextMonthDateObject` description corrected (month after the *start* date; also noted the start-day-exclusive range semantics).
- `createZuluStartDate` description corrected ("start of day" → same wall-clock time reinterpreted as UTC).
- `toCapitalize` / `toNormalString` descriptions corrected (lowercase-the-rest / sentence case).

#### Tests (modified where they encoded old/wrong behavior — user approved test edits)
- `general-utils-test.js`: `getRandomNumber(5,10)` offset test now expects `[5,10)`; the vacuous "optional safety check" replaced with a real timeout regression test (`{status:"timed out"}`).
- `file-system-utils-test.js`: `createDirPath` now compares slash-normalized (library convention — docs updated to state it); `deleteAllInDirPath` now asserts `status: "success"`.
- `node-utils-test.js`: the echo test referenced an undefined `command` inside a catch-all → it never ran. Fixed to `echo hello` and made it assert; **added a regression test that `echo pwned > victim.txt` is blocked** (and creates no file); removed stale `createNodeModule`/`getRequestResult` destructuring.
- `url-utils-test.js`: removed stale `cleanApiUrl` destructuring (never existed in this version).

#### Docs updated
`docs/date-utils.md`, `docs/file-system-utils.md` (boundary-safe containment note, recursive defaults, slash-normalized `createDirPath`, failure-shape clarifications), `docs/general-utils.md` (waitForCondition timeout/return, getRandomNumber, moderator return), `docs/json-utils.md`, `docs/mcp.md` (callback-id args for debounce/waitForCondition/moderator, urlToQueryStringObject shape, createZuluStartDate, toNormalString), `docs/node-utils.md` (rewritten sections 1–3: security filter chain, correct success/failure shapes, APPDATA), `docs/objects-array-utils.md`, `docs/string-utils.md`, and the mirrored sections in `README.md`.

**Test run results**
- All 8 suites: **202/202 passed, 0 failures, no deprecation warnings.** date 35, file-system 47 (was 46/47), general 24, json 10, node 6 (new redirect-regression test included; DEP0190 gone), objects-array 31, string 25, url 24.
- MCP layer smoke-tested (tools.js + callbacks-registry.js handlers with a zod stub): all handlers return schema-shaped results.

**Failed / abandoned**
- None this session.

**Deliberately left alone (documented quirks, tests green)**
- `isFileEmpty`/`isDirectoryEmpty` return `true` for unreadable/missing entries (guard semantics for `deleteAllEmpty*`).
- `checkSubDomain` substring containment is its documented behavior (lookalike hosts can match).
- `toCapitalize` lowercases the rest of the string (tested intent).
- `moderator`'s `globalIndex` advances in `bulkCount` steps (matches tests).
- Out of scope: `development/` (WIP, unused, broken deps), `node-utils-old.js` (archived), `error-handler.js` (trivial).

---

### Template for future entries (copy this)
```markdown
### YYYY-MM-DD — <title>
**Accomplished**
- ...
**Test run results**
- <suite>: <pass>/<total> ...
**Pending handed off**
- ... (also add/update entries in "Pending / Next Missions")
**Failed / abandoned**
- ... (be honest; include error output references)
```
