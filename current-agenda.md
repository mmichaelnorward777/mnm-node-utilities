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
| `file-system-utils.js` | Permission-enforced `fs`/`path` wrapper. Builds the `userFileSystemPermissions` Map from `userAllowedPaths` ("rwdx" letters). Bulk ops, MIME table, `createDirPath`, `appendFile`/`appendFileSync`, `searchInFiles` (regex over gated tree), `findFilesByPattern` (deterministic hand-rolled glob `*? **`, no braces). Throws `Denied Access Error` on violation. |
| `general-utils.js` | `generateUuid(radix, algorithm)` (`"rfc4122"` default via `crypto.randomUUID()`; `"pseudo"` legacy opt-in), `waitForCondition` (bounded, async-cond aware), `moderator`, `slowDown`, `enumerate`, `getRandomNumber` (`[min,max)`, `crypto.randomInt` for integer bounds), `replaceWithForwardSlash`, `debounce`, `getNumericValue`, `getValidatedStringValue`. |
| `date-utils.js` | Dates/times: parsing (`getDateTimeObject`), `dateTimeObject`, elapsed, timezone offsets & business-TZ helpers, `createTzScheduleObject`, month/date-range generators. |
| `string-utils.js` | `toUrl`, `toCapitalize` (lowercases rest), `toCapitalizeAll`, `toNormalString`, `getInitials`, `toCamelCase`, `parseCsv` (RFC-4180 state machine → `{rows,truncated}`), `base64Encode`/`base64Decode` (strict validation). |
| `url-utils.js` | `urlConstructor`, `objectToQueryString`/`queryStringToObject` (bracket syntax), `urlToQueryStringObject`, `objectToDotNotation`/`dotNotationToObject`, `getDomain`, `checkSubDomain`. |
| `json-utils.js` | `parseValidatedJSON`; `createJsonFileObject` → `JsonFile` (`getSavedData`/`addData`/`clearData`). |
| `objects-array-utils.js` | `getValidatedPropValues`, `isObjectInArray`/`isObjectUnique`, `getAllObjectKeys`, sorts, `objectToString`, `filterUnlistedObjects`, `shuffleArr`, `objectCompare`, `assignProps`, `deepMerge`. |
| `node-utils.js` | `spawnOnChildProcess` (fork + execute-permission; **demoted from the default MCP toolset 2026-12-16**), `getAppDataDirPath` (APPDATA on win), `runSystemCommand` (realpath + permission gate, chain/binary/flag/bounds filters — binary names normalized to bare lowercase basename w/ `.exe|cmd|bat|com` stripped, override flags banned bare **and** value-attached `--flag=x`, **character whitelist**, env stripped to PATH, 90s timeout). |
| `hash-utils.js` | `hashString` / `hashFile` (streaming, `r`-gated). Algorithms = explicit allowlist `sha256|sha512|sha1|md5`; output `hex|base64`. |
| `network-utils.js` | `fetchUrl` — **fail-closed** `networkAllowedHosts` gate + SSRF controls (scheme http(s), GET/HEAD, resolved-address check unless IP-literal/`localhost` grant, per-hop redirect re-validation, `maxBytes`/`timeoutMs`/`maxRedirects`). DNS-rebinding TOCTOU documented. Zero-dep global `fetch`. |
| `git-utils.js` | `gitReadOnly(cwd, subcommand, args, {timeoutMs})` — read-only git: subcommand allowlist (`status/log/diff/show/blame/ls-files/rev-parse/describe`), forced no-pager flags, argument blacklist incl. value forms, `GIT_*` env rebuilt from scratch (`GIT_CONFIG_GLOBAL`→`/dev/null`, `GIT_CONFIG_NOSYSTEM=1`), shell-free spawn, output cap + kill. Blocked vectors resolve `statusOk:false` (never throws); `git` stays banned in `runSystemCommand`. |
| `mcp/tools/secondary-all-tools.js` | The full MCP tool-descriptor catalog: `getMcpTools(z, utils)` → **119 descriptors** `{urlName,title,description,inputSchema,outputSchema,metadata.group,handler,isSync?}` (12 `isSync`). **Host injects zod as `z`.** Moved here from root `tools.js` (2026-12-14); `index.js` still re-exports it as `getMcpTools`. `create-json-file-object` removed 2026-12-16 (methods don't cross the MCP wire). Schemas = published intent. |
| `mcp/tools/primary-reduced.js` | `PRIMARY_TOOL_NAMES` — the curated **37-tool** DEFAULT toolset (extended + spawn demoted 2026-12-16; rationale in comments). Editable. |
| `callbacks-registry.js` | `initializeCallbackRegistry(utils, mcpTools, z)`: adds **8** tools — 5 registry (`register-callback`/`get-`/`remove-`/`list-`/`clear-`) + callback-id `moderator`/`debounce`/`waitForCondition` (raw-function catalog entries removed 2026-12-16). |
| `helpers/error-handler.js` | Trivial `JSON.stringify` error wrapper. |
| `helpers/get-safe-writable-paths.js` | Auto-detects safe writable paths (home, appdata, secondary drives, volumes) — used when `userAllowedPaths` is empty; results get `rwdx`. |
| `docs/*.md` | Per-module API docs; `docs/mcp.md` = MCP tool catalog + host contract. `README.md` mirrors module docs. |
| `mcp/TOOLS.md` | Tool-by-tool usage guide for the server: the 37 primary tools (args + returns + permission needs), what `--toolset all` adds (78 tools), the network gate, custom toolset files, urlName discovery snippet. |
| `test/` | Per-suite scripts using `test/test-runner.js`; run via `npm run test-date|test-file-system|test-general-utils|test-json-utils|test-node-utils|test-objects-array-utils|test-string-utils|test-url-utils|test-hash-utils|test-git-utils|test-network-utils`. Scratch dirs under `test/sample-directory/`. |
| `development/` | **Unused WIP** (its README says so): `classes/event`, `classes/process`, `miscs/get-geo-tz.js` — needs external deps (luxon, geo-tz, Playwright), broken imports. Out of scope. |
| `node-utils-old.js` | Archived predecessor, not imported. |
| `current-agenda.md` | This file — session state, rules, map, log. |
| `mcp/` | Standalone stdio MCP server (`server.js`) hosting `../index.js` + `./tools/secondary-all-tools.js` — transport/registration/config only, zero tool-logic duplication. Allowed paths via `--allowed-paths`/`--config <json-file>`/`MNM_ALLOWED_PATHS`/`MNM_CONFIG` (that precedence; file = bare array or `{userAllowedPaths, networkAllowedHosts}`, parsed as data). **Fail-closed boot (4.0.0):** with no path grant the server exits 1 unless `--allow-auto-paths`/`MNM_ALLOW_AUTO_PATHS=1`. Network grants (`fetch-url`): `--allowed-hosts`/config `networkAllowedHosts`/`MNM_ALLOWED_HOSTS`. Toolset via `--toolset primary|all|<json>`/`MNM_TOOLSET` (default `primary` = **37** tools; `all` = **115** = 119 catalog − 12 `isSync` + 8 registry). `maxToolInputElements: 1000`; graceful SIGINT/SIGTERM shutdown. Owns `@modelcontextprotocol/sdk` + `zod` in `mcp/package.json` (root stays dependency-free; root `files` allowlist excludes the server but ships `mcp/tools/secondary-all-tools.js`). `npm test` (from `mcp/`) runs the end-to-end stdio smoke test (**67 checks** incl. toolset modes, input-size guard, fetch gating vs a loopback server, config channels; shutdown asserts on Linux only). See `mcp/README.md`. |
| `mcp/Dockerfile` + `mcp/DEPLOYMENT.md` | Hardened non-root container (build + boot verified with Docker 2026-12-16) + deployment guide: container/systemd posture, read-only mounts, and the honest guardrail-vs-boundary framing (OS isolation is the security boundary). `.dockerignore` at repo root. |
| `.github/workflows/ci.yml` + `.github/dependabot.yml` | CI (authored locally 2026-12-16; **activates when the user pushes**): matrix `windows-latest`+`ubuntu-latest` × Node 20/22/24 all 11 library suites; `mcp/` smoke on 22/24. First real coverage of the Unix `spawn(cmd,args)` no-shell branch, `/dev/null` gitconfig trick, SIGINT shutdown check. Dependabot: npm, both package locations. |

## Pending / Next Missions

### 1. (PENDING) — Housekeeping: push + first-CI watch (commit DONE)
- ✅ **Committed 2026-12-17**: `bfeccd7 "current working state"` (37 files — the full 2026-12-16 hardening/capability batch + this session's docs completion, verified at 275/275 + 67/67 before commit) and `3bac6d0 "current-working state"` (the tree-walk-semantics docs + log addenda). Tree clean at `3bac6d0`.
- Version bump **done**: root `package.json` = **4.0.0** (set 2026-12-16). Breaking changes worth stating in release notes: MCP server **fail-closed boot** (auto-safe-paths fallback now opt-in via `--allow-auto-paths` / `MNM_ALLOW_AUTO_PATHS=1`), `spawn-on-child-process` demoted out of the default toolset, `create-json-file-object` removed from the MCP catalog (library-level factory unchanged), **`generateUuid`/`generate-uuid` default algorithm flipped `pseudo` → `rfc4122`** (crypto-random UUIDv4 is now the default; the collision-prone legacy generator stays available as `generateUuid(16, "pseudo")` / explicit `algorithm: "pseudo"`), plus the 2026-12-14 behavior fixes (`getRandomNumber` range, bulk-delete `recursive` defaults, `getAppDataDirPath` APPDATA, `urlToQueryStringObject` output shape, banned-binary/flag normalization). Remaining library signature change: `generateUuid`'s second parameter is new and optional — callers who want old output must pass `"pseudo"` explicitly.
- After commit: **user pushes** so `.github/workflows/ci.yml` activates. First real run of the Unix `spawn(cmd,args)` no-shell branch, the `/dev/null` gitconfig trick, and the SIGINT shutdown assertion — check the ubuntu `mcp-server` job for "graceful shutdown" PASSING (not skipped) on that first run.
- Optional release polish (not blocking): GitHub release/tag `v4.0.0` with the breaking-changes list above.

### 2. (DONE 2026-12-16/17 — production-hardening batch; details in the 2026-12-17 log entry)
- ✅ 2a `BANNED_FLAGS` value-form fix — flag name checked before `=`; `--prefix=./x` / `-t=y` rejected like bare forms; node suite extended.
- ✅ 2b `maxToolInputElements: 1000` passed to `new McpServer`; smoke asserts an oversized `tools/call` argument structure is rejected (InvalidParams) and the server survives.
- ✅ 2c Graceful shutdown on SIGINT/SIGTERM (close → exit 0; double-signal exits fast); smoke asserts it on ubuntu (skipped on win32 where external signals aren't deliverable to the spawned child).
- ✅ 2d `.github/workflows/ci.yml` + `.github/dependabot.yml` authored locally — windows+ubuntu matrix, Node 20/22/24 all 11 suites, mcp smoke on 22/24, dependabot for both package locations.
- ✅ 2e **Decision (b)**: `spawn-on-child-process` demoted to opt-in (removed from `PRIMARY_TOOL_NAMES`, rationale comment; still available via `--toolset all`/custom files).
- ✅ 2f **Decision (b)**: fail-closed boot + `--allow-auto-paths`/`MNM_ALLOW_AUTO_PATHS=1` opt-in flag; smoke + docs updated.
- ✅ 2g `mcp/Dockerfile` **built and boot-verified with real Docker** (non-root user, fail-closed boot check, help/ready checks) + `mcp/DEPLOYMENT.md` (container/systemd posture, honest guardrail-vs-boundary framing) + root `.dockerignore`.
- 🔴 **2h — THE ONLY REMAINING DEFERRED ITEM (user decision)**: HTTP/streamable transport + bearer auth for remote/shared deployment. Only if the user wants it; loopback-only verification possible here. Do not start without a go.

### 3. (DONE 2026-12-16 — capability additions, all shipped)
- ✅ 4a `search-in-files`, 4b `find-files-by-pattern`, 4c `append-file` (+`append-file-sync` twin) in `file-system-utils.js`; ✅ 4d entropy hardening (`generateUuid` `rfc4122` opt-in param, `crypto.randomInt` in `getRandomNumber`); ✅ 4e `hash-utils.js` (`hash-string`/`hash-file`); ✅ 4f `parse-csv` + `base64-encode/decode` in `string-utils.js`; ✅ 4g `network-utils.js` gated `fetch-url` (`--allowed-hosts` channels, per-hop SSRF checks, DNS-rebinding caveat documented). Workflow completed per mission: catalog descriptor → primary membership decided (`append-file`, `search-in-files`, `find-files-by-pattern`, `hash-file`, `git-read-only` IN; `fetch-url`/`hash-string` secondary) → docs + smoke updated (67 checks).

### 4. (DONE 2026-12-16 — read-only git tool)
- ✅ `git-utils.js` shipped exactly per mission: subcommand allowlist (`status/log/diff/show/blame/ls-files/rev-parse/describe`, also as `z.enum` schema layer), forced `--no-pager`/config-nulling flags (NOT `-c diff.external=` — empty value *enables* ext-diff; removed after live verification), argument blacklist incl. value forms, rebuilt env (`GIT_CONFIG_GLOBAL=/dev/null` — works on both platforms — `GIT_CONFIG_NOSYSTEM=1`, all ambient `GIT_*` stripped), shell-free spawn, output cap + timeout kill. Regression suite (14 tests) covers the blocked/allowed vectors from the mission; included in the CI matrix.

### 5. (PENDING, optional)
- Interactive pass with `npx @modelcontextprotocol/inspector node mcp/server.js` (automated stdio smoke covers the same protocol surface; this is for eyeballing).

---

## SESSION LOG (append new dated entries at the TOP; never delete history)

### 2026-12-17 (later) — `generateUuid` default flip, commit-safety audit, walk/glob probe + docs
**Accomplished**
- User decision after reviewing the entropy discussion ("remove the weak one… or flip it") — chose the **flip** over removal so legacy output stays reachable via explicit `algorithm: "pseudo"` (removal would strand anyone depending on the configurable radix; rfc4122 ignores radix).
- `general-utils.js`: `generateUuid(num = 16, algorithm = "rfc4122")` — no-arg calls now return a real `crypto.randomUUID()` v4; `"pseudo"` mode now strictly opt-in.
- MCP descriptor `generate-uuid`: schema `.default("rfc4122")` + description updated (the descriptor's zod default previously pinned `"pseudo"`, so flipping the library alone would NOT have flipped the tool).
- Tests (`general-utils-test.js`): "default mode is legacy pseudo" replaced with "default is rfc4122 (crypto-random v4, unique)"; the radix test retargeted to explicit `"pseudo"` (+ a legacy-shape assertion for `generateUuid(undefined, "pseudo")`).
- Docs mirrored: `docs/general-utils.md`, `docs/mcp.md` (tool entry + category table), `README.md`, `mcp/TOOLS.md`. Map + release-notes list (mission #1) updated here.
- Noted, NOT changed (awaiting explicit go): `generateUuid` radix outside 2–36 throws a raw `RangeError` from `toString()` (legacy, unguarded); candidate hardening = validate and throw a clear message (or clamp), + state 2–36 in schema/docs. Separate idea logged in mission queue notes: nanoid-style short IDs if ever wanted.
- **Post-flip verification & commit-safety audit** (after user asked "tested all changes?" / "safe to commit?"): re-ran the FULL battery *after* the flip — 11 suites **275/275** + smoke **67/67**; confirmed both `package-lock.json` files are tracked (CI `npm ci` + caching will work), `.gitignore` covers `node_modules/` (existing `mcp/node_modules/` ignored), untracked file list = 15 intentional files only, no temp leakage. Verdict: safe to commit; remaining unverified legs are unix-only paths that only the first CI run can exercise.
- **walkFiles/globToRegExp probe** (user asked what they do): live probes confirmed the documented glob subset (`*.js` base-name-at-any-depth, `src/**/` relative-path, `?` one char, `.` literal) AND discovered an undocumented-but-good property: the walker reads dirs via `readdir withFileTypes`, so **symlinks/junctions match neither `isDirectory()` nor `isFile()` and are skipped** — verified with a junction loop (`loop →` root) that returned normal results in ~1 ms: no link-escape, no infinite recursion. Documented it (it was missing from docs/README) as "Tree-walk semantics" in `docs/file-system-utils.md` + one-liners in README entries 46/47.

**Test run results**
- All 11 suites re-run *after* the flip: **275/275, 0 failed** (identical per-suite counts — the flip only touches general-utils).
- test-general-utils (post-flip, detailed): **29/29, 0 failed** (test count unchanged — the three uuid tests were rewritten for the new default; legacy-shape coverage now runs via explicit `"pseudo"`).
- mcp smoke: **67/67, 0 failed** (the smoke's `generate-uuid` call on the custom-toolset path only asserts a string result, so the schema-default flip passes through cleanly).

**Pending handed off / Failed / abandoned**
- None new beyond the radix-guard suggestion above (queued in mission #1 notes as optional).
- Footnote (transparency): the first run of the walk/glob probe threw one `Denied Access Error` on a valid grant that never reproduced across identical reruns (permission checks are pure string containment; temp-dir-only; nothing in the repo depends on it). Recorded so a future session doesn't mistake it for a known bug.

---

### 2026-12-17 — Recovery session: completed the 2026-12-16 batch that died mid-flight (output limit → failed compaction)
**What happened (context for future sessions)**
- Session `ses_d7ef0a082ffeOTkecJ5bQVlbbg` (started 2026-12-16 ~06:53, user go-ahead for everything: "decide on them… still calls the same method name, still yields the same result") executed missions 2a–2g, 3a–4g, 4 and the 4.0.0 bump, reached smoke 67/67, then hit the **model output limit** while updating `mcp/README.md` catalog counts. Auto-compaction returned an empty summary and the session was unrecoverable. **No code was lost** — every edit was already on disk; only documentation completion and the agenda log were missing.
- This session verified the whole on-disk state (git status/diff, full test matrix, catalog re-measurement), then finished the docs.

**Accomplished (previous session, verified on disk here)**
- **2a** `BANNED_FLAGS` value-form fix (`flag.split("=")[0]`) + 2 regression tests. **2b** `maxToolInputElements: 1000`. **2c** graceful SIGINT/SIGTERM shutdown. **2d** `.github/workflows/ci.yml` (win+ubuntu × Node 20/22/24, all 11 suites; mcp smoke 22/24) + `.github/dependabot.yml`. **2e decided → (b)**: `spawn-on-child-process` demoted from `PRIMARY_TOOL_NAMES` (rationale comment). **2f decided → (b)**: fail-closed boot + `--allow-auto-paths`/`MNM_ALLOW_AUTO_PATHS=1`. **2g** `mcp/Dockerfile` built & boot-verified with real Docker + `mcp/DEPLOYMENT.md` + `.dockerignore`.
- **Capability batch**: `file-system-utils.js` + `appendFile`/`appendFileSync`/`searchInFiles`/`findFilesByPattern` (hand-rolled deterministic glob `*? **`, no braces — deliberately not `fs.globSync`); `general-utils.js` `generateUuid(radix, algorithm)` `rfc4122` opt-in + `crypto.randomInt` in `getRandomNumber`; new `hash-utils.js`, `network-utils.js` (fail-closed `fetch-url`, per-hop SSRF, DNS-rebinding TOCTOU documented honestly), `git-utils.js`; `string-utils.js` + `parseCsv` (RFC-4180 state machine)/`base64Encode`/`base64Decode` (strict). All wired via `index.js`; catalog descriptors + primary set extended (primary 33→37; new in primary: append-file, search-in-files, find-files-by-pattern, hash-file, git-read-only). New suites `test/hash-utils-test.js`, `test/git-utils-test.js`, `test/network-utils-test.js` + package.json scripts. `create-json-file-object` **removed from the MCP catalog** (12th isSync is `append-file-sync`). `docs/` for every touched/new module. Git null-device lesson: `\\.\nul` breaks Git for Windows MSYS — use `/dev/null` (works both platforms). `-c diff.external=` lesson: an empty value **enables** ext-diff with a broken command — removed; config nulling already makes it unreachable.

**Accomplished (this session)**
- Verified counts against the real catalog import (not the agenda's old claims): **119 descriptors (12 `isSync`) + 8 registry-added = 127 unique names, 115 registrable (`all`), 37 primary**; the old 116/105/11 numbers in this file were already wrong pre-2026-12-16.
- **Finished `mcp/README.md`** (previous session died here — bottom half still said 116/33/105/11): corrected Behavior notes, catalog snippet header, Layout (added Dockerfile/DEPLOYMENT.md), Testing description (67 checks incl. input-size guard + fetch gating + CI-only shutdown).
- **Rewrote `mcp/TOOLS.md`** (untouched by previous session): 37-tool primary reference (added append/search/glob rows, hash + git sections, `rfc4122` uuid arg, CSPRNG note), spawn demotion note, `all` = 78 additional with recomputed group counts (JSON row removed — catalog removal noted; String 6→9; Network 1 gated), registry section corrected to 8 additions (raw moderator/debounce/waitForCondition entries now live only as callback-id versions).
- **Mirrored into root `README.md`** (untouched by previous session): title/TOC V3→V4 + new module links; File System API 44–47 (`appendFile`/`appendFileSync`/`searchInFiles`/`findFilesByPattern`); `generateUuid`/`getRandomNumber` updates; `runSystemCommand` binary-normalization + override-flag bullets; String API 7–9; **new Hash/Network/Git Utils sections** (full API + security framing incl. DNS-rebinding caveat); Testing 11 suites; Standalone MCP Server paragraph (37/115, fail-closed boot, `--allowed-hosts`, DEPLOYMENT.md).
- **`docs/mcp.md`**: `create-json-file-object` replaced with a tombstone note (was still listed as a live tool), category table JSON row 2→1, total "122"→**121**; `mcp/README.md` docs-map count updated to match.
- Deleted my temporary measurement script from `mcp/test/` (smoke's own temp files self-clean in `finally`).

**Test run results**
- All 11 root suites: **275/275, 0 failures** — date 35, file-system 58 (was 47), string 38 (was 25), url 24, general 29 (was 24), json 10, node 10 (was 8), objects-array 31, hash 10, git 14, network 16.
- mcp smoke: **67/67** (verified twice this session; `[graceful shutdown]` reports SKIPPED on win32 by design — the CI ubuntu job is its real execution).
- `npm pack --dry-run`: **30 files** (24 + 3 new modules + 3 new docs), no `mcp/server.js`, host-contract export intact.

**Pending handed off**
- Mission #1: `/review uncommitted` → user commits both waves; user pushes to activate CI (watch the ubuntu shutdown assertion on first run). Release notes: the 4.0.0 breaking-change list in #1.
- Mission 2h (HTTP transport + bearer auth) — 🔴 user decision only. Mission 5 inspector eyeball — optional.

**Failed / abandoned**
- Previous session died on model output limit; retry of auto-compaction produced an empty summary ("start a new session to continue") — the agenda's session log being absent is the consequence; corrected here.
- Previous session left docs incomplete (root README untouched, TOOLS.md stale, docs/mcp.md had the dead `create-json-file-object` entry) — all fixed here. No other failures found; everything it claimed in code was verified working.

---

### 2026-12-14 (post-close) — Missions #3 (capability additions) and #4 (read-only git tool) queued
**Accomplished**
- Post-wrap discussion (production-grade assessment → Kilo-tool comparison → "would you use these?" challenge) distilled into two new queued missions per user request:
  - **Mission #3** — catalog additions surviving the "agent whose only world-access is this server" filter: `search-in-files`, `find-files-by-pattern`, `append-file`, entropy hardening (`crypto.randomUUID`/`randomInt`), `hash-*`, `parse-csv`/`base64` (pipeline niche), and the strategic gated `fetch-url` with `networkAllowedHosts` + SSRF design requirements. Rejections recorded (gzip, orchestration tools, HTML parser) with reasons.
  - **Mission #4** — read-only git tool: subcommand allowlist (`status/log/diff/show/blame/ls-files/rev-parse/describe`), forced `--no-pager`/no-ext-diff flags, argument blacklist (`-c`, `--git-dir`, `--output`, …), fully stripped `GIT_*` env incl. null-config trick — new `git-utils.js` module, shell-free spawn; `git` stays banned in `runSystemCommand`.
- Mission #2 annotated as the confirmed production-grade roadmap (user directive not to drop items when reordering).
- Assessment conclusions worth remembering: production-grade for single-operator trusted mounts today; the permission model is a guardrail, not a sandbox — OS-level isolation is the boundary; read-only git in the harness stays allowed (the harness's sandbox + per-command mutation approval is the real control).

**Test run results** — none; agenda-only change, no code touched.
**Pending handed off** — Missions #1–#5 now constitute the complete next-session queue. **Failed / abandoned** — none.

---

### 2026-12-14 (session end) — `mcp/TOOLS.md` written; day wrap-up & handoff state
**Accomplished**
- **`mcp/TOOLS.md`** — the per-tool usage guide: how toolset selection works, how to call tools (text + `structuredContent` shapes, permission-error behavior), full reference for the 33 primary tools (args/returns/permission needs per group), a mapped summary of the 72 tools `--toolset all` adds (incl. the `create-json-file-object` non-serializable-over-MCP caveat and the callback subsystem's arbitrary-code warning), custom-toolset file authoring, a verified shell snippet to list every valid `urlName` (108 catalog + 5 registry-added), and how to edit `primary-reduced.js`.
- Linked from `mcp/README.md` (new docs map table + layout tree), `docs/mcp.md`, and root `README.md`.

**Test run results**
- No code changed this final round (docs only). State at close, verified this session: mcp smoke **36/36**, root suites **204/204**, `npm pack --dry-run` **24 files** (host contract `getMcpTools` import verified working).

**End-of-day repo state (for the next session)**
- Repo today: full audit & fixes → agenda/rules created → committed as `ce1310a "current working state"` → then this session's five follow-on rounds, ALL UNCOMMITTED: ① standalone `mcp/` server + smoke, ② `--config`/`MNM_CONFIG` config files, ③ banned-binary `.exe`/case/path bypass fix, ④ toolsets: catalog moved to `mcp/tools/`, curated `primary-reduced.js` (33) as server default, `--toolset`/`MNM_TOOLSET` with fail-closed custom JSON files, ⑤ docs (`mcp/TOOLS.md` + links).
- Git will show the `tools.js` move as `D` until staged (then rename). `git status` modified: `index.js`, `node-utils.js`, `package.json`, `test/node-utils-test.js`, `README.md`, `docs/mcp.md`, `docs/node-utils.md`, `current-agenda.md`; new: entire `mcp/` tree.
- Nothing broken, nothing half-finished; Pending mission #1 is the complete to-do list.

**Pending handed off** → see Pending / Next Missions #1 (review+commit, 4.0.0 decision, `BANNED_FLAGS` value-form fix, optional Inspector pass).
**Failed / abandoned** → none.

---

### 2026-12-14 (latest) — MCP toolsets: catalog moved to `mcp/tools/`, default cut to curated 33
**Accomplished**
- After a curation exercise (measured the full registration at **82 KiB ≈ 21,000 tokens** of client context per conversation), user directed: curated list → `primary-reduced.js`, root catalog → `mcp/tools/secondary-all-tools.js`, selection configurable like `--config`.
- **Moved** `tools.js` → `mcp/tools/secondary-all-tools.js` (hash-verified copy + remove; git sees a rename on next commit). `index.js` now imports/re-exports from the new path — `import { getMcpTools } from 'mnm-node-utilities'` (documented host contract, README + docs/mcp.md) verified still working. No other file imported `./tools.js`.
- **`mcp/tools/primary-reduced.js`** — `PRIMARY_TOOL_NAMES`: 33 curated urlNames with selection rationale in comments (fs sandbox core 14, deterministic date/TZ 5, URL 5, bulk data ops 4, entropy 2, exec 2, salvage-JSON 1; drops = native-LLM string/case work, duplicates, whole-table dumps, `create-json-file-object` [methods don't cross the MCP wire], and the callback subsystem — `register-callback` takes arbitrary code, now off by default, security-positive).
- **`mcp/server.js`** — new `--toolset <primary|all|<json-path>>` + `MNM_TOOLSET` (CLI wins; default **primary**). Custom files: bare array of urlNames or `{tools:[...]}`, JSON data only, **fail-closed** on unknown names ("Refusing to start with a partial or mistyped toolset"). CLI parsing refactored into `parseCliArgs` shared by allowed-paths + toolset. `applyToolSet` filters the descriptor dict after `initializeCallbackRegistry` (so custom sets can include registry tools when they opt in); isSync names treated as unknown (never registrable). `--help`/header updated.
- **Packaging**: root `files` allowlist: `"tools.js"` → `"mcp/tools/secondary-all-tools.js"`. Verified via `npm pack --dry-run`: 24 files, catalog ships, `mcp/server.js`/`primary-reduced.js` do not.
- **Docs**: `mcp/README.md` (new "Toolsets" section, layout, behavior notes, testing description), `docs/mcp.md` standalone section (toolset + new catalog location), root `README.md` standalone subsection.

**Test run results**
- mcp smoke RESTRUCTURED: **36/36** — default registration EXACTLY equals the primary list (33); exclusion checks (`list-callbacks`, `to-capitalize`, `date-time-object`, `readdir-sync` absent); `--toolset all` → 105 + callback lifecycle + date-time-object content; `MNM_TOOLSET` env; custom 2-tool JSON set (registers exactly 2, callable); unknown toolset value and unknown urlName both exit 1; all previous allowed-paths/config-file/failure checks retained.
- All 8 root suites after the `index.js` import change: **204/204, 0 failures** (date 35, file-system 47, general 24, json 10, node 8, objects-array 31, string 25, url 24).
- `npm pack --dry-run`: 24 files, host-contract import OK.

**Pending handed off / Failed / abandoned**
- None failed. Version-bump note in mission #1 updated (deep-import break → lean 4.0.0). All session changes remain uncommitted.

---

### 2026-12-14 (later still) — runSystemCommand: closed .exe/.cmd/case/path bypass of banned binaries
**Accomplished**
- While answering "what commands does runSystemCommand accept?", verified live that `git --version` was blocked but **`git.exe --version` executed** — `BANNED_BINARIES.has(cmd)` matched the raw first token only, so on Windows every `.exe` variant (`git.exe`, `cmd.exe`, `powershell.exe`, `bash.exe`), any letter case (`GIT`), and path-qualified forms (`./git`, `X:/path/git.exe`) bypassed the bans. User approved fixing it now.
- **Fix (`node-utils.js`)**: new `isBannedBinary(token)` normalizes via `path.basename(token).toLowerCase()` + strips a trailing `.exe|cmd|bat|com` (case-insensitive) before the banned-set lookup; execution still uses the original token. `./git`, `git.exe`, `cmd.exe`, `powershell.exe`, `git.cmd`, `GIT` now all return the standard ban message.
- **Tests (`test/node-utils-test.js`)**: +2 regression tests (bare-name ban; variant list `git.exe`/`GIT`/`./git`/`cmd.exe /c echo hi`/`powershell.exe -NoExit`/`git.cmd` — deterministic pre-spawn checks, cross-platform). Suite 6 → **8 tests**.
- **Docs**: banned-binaries bullet in `docs/node-utils.md` + mirrored paragraph in `README.md` now state the normalization rule.
- Live re-verified: `git.exe`/`cmd.exe` blocked with "explicitly banned", `echo hello` still executes.
- Noted (NOT fixed — queued in Pending mission #1): same-class `BANNED_FLAGS` value-form bypass (`--prefix=./elsewhere` passes `has(arg)` whole-token comparison).

**Test run results**
- test-node-utils: **8/8, 0 failed**. (No other module touched; other suites unaffected.)

**Pending handed off / Failed / abandoned**
- Nothing new beyond the queued `--prefix=`-form item; all session changes remain uncommitted.

---

### 2026-12-14 (later) — mcp/: JSON config-file support (`--config` / `MNM_CONFIG`)
**Accomplished**
- User asked how `userAllowedPaths` translates in the standalone server and requested a config-file option. Implemented in `mcp/server.js`:
  - Precedence (explicit beats file, both beat env twins): `--allowed-paths` > `--config <path>` > `MNM_ALLOWED_PATHS` > `MNM_CONFIG` > auto-safe-paths fallback (warning updated to name all four channels).
  - Config file accepts a **bare array** or `{ "userAllowedPaths": [...] }`; entries validated identically to inline JSON. Read with `fs.readFileSync` + `JSON.parse` — **data only, never executed** (documented; strict JSON only).
  - Failure modes exit 1 with clear stderr: missing file, invalid JSON, wrong shape (e.g. `42`). `--config=<path>` inline form also supported; `--help` updated.
- `mcp/test/smoke.js` extended: `--config` object-form run, `MNM_CONFIG` bare-array run (both assert `get-user-allowed-paths` echoes the grant), plus two `spawnSync` failure-mode assertions. Temp config files cleaned in `finally`.
- Docs: `mcp/README.md` (four-channel precedence, file formats, data-only note, test description), `docs/mcp.md` + root `README.md` config lines updated.

**Test run results**
- mcp smoke: **29/29** (25 previous + 4 new config-file checks). No library code touched — root suites unaffected.

**Pending handed off / Failed / abandoned**
- Nothing new; previous entry's notes stand (mcp round still uncommitted → `/review uncommitted`).

---

### 2026-12-14 — Standalone MCP server (`mcp/`) built and verified
**Accomplished**
- **`mcp/package.json`**: `"type": "module"`, `bin` + `start`/`test` scripts; owns `@modelcontextprotocol/sdk@1.32.2` + `zod@4.6.7` (installed by running `npm install` **inside `mcp/`**). Root `package.json` remains dependency-free.
- **`mcp/server.js`** (stdio): hosts the library exactly per the `docs/mcp.md` host contract — `getUtilities({userAllowedPaths})` → `getMcpTools(z, utils)` → `initializeCallbackRegistry(utils, tools, z)` with the mcp folder's zod. Registers **105 of 116** descriptors (the 11 `isSync: true` variants skipped per the README host contract — each has an async counterpart); passes `title`/`description`/`inputSchema`/`outputSchema` straight through; `metadata.group` exposed via tool `_meta`; handler wrapper parses each handler's JSON text payload into `structuredContent` (the SDK requires it whenever an `outputSchema` is declared); handler throws (e.g. `Denied Access Error`) become `isError` tool results — server never crashes. Config: `--allowed-paths <json>` CLI arg or `MNM_ALLOWED_PATHS` env; with neither, logs a loud stderr warning and falls back to the library's auto-safe-paths (`rwdx`). stdout carries JSON-RPC only; all logs on stderr; `--help` supported.
- **`mcp/test/smoke.js`** (`npm test` from `mcp/`): spawns the server over stdio twice (once via env config, once via CLI arg) with the SDK's `Client`/`StdioClientTransport` — the mission's verification list plus schema-shape checks.
- **Library fix (`tools.js`)** found while wiring: `urlToQueryStringObject`'s `outputSchema` was `z.object({...}).nullable()` at the TOP level — that shape (a) breaks SDK 1.32's `validateToolOutput` (normalizes to `undefined`, then `safeParseAsync(undefined)` crashes every call) and (b) misrepresented the actual return, which is always `{ result: Object|null }` (null for invalid URLs). `.nullable()` moved onto the `result` field. `docs/mcp.md` already documented "…or `null` if the URL is invalid", so no doc change was needed; no library test encodes the old schema.
- **Docs**: created `mcp/README.md` (run/inspector instructions, config formats, auto-safe-paths security warning, behavior notes); added "Standalone Server" section to `docs/mcp.md`; added "Standalone MCP Server (`mcp/`)" subsection to root `README.md`.
- **Packaging**: root `package.json` gained a `files` allowlist — `npm pack --dry-run` verified: 24 files (modules + `helpers/` + `docs/` + README), **no `mcp/`**, no deps. Also excludes `test/`, `development/`, `current-agenda.md`, and archived `node-utils-old.js`.
- **SDK/zod compatibility findings** (verified against installed SDK source, SDK 1.32.2 + zod 4.6.7): the SDK auto-detects zod v3 and v4 (`_def`/`_zod`) and `registerTool` accepts full `z.object()` schemas directly (no raw-shape conversion needed); `outputSchema` MUST be a top-level object schema — `server.js` degrades gracefully (registers without it + warns) if a future descriptor violates that instead of crashing.

**Test run results**
- mcp smoke: **25/25** — tool count/registration (incl. registry tools; `readdir-sync` absent), `date-time-object` structured content, `check-dir-path-permissions` true/false, callback register→list→status→clear, `read-file` outside allowed paths → `isError` + "Denied Access Error", `url-to-query-string-object` object + null shapes, `--allowed-paths` CLI config run.
- All 8 root suites re-run after the `tools.js` edit: **202/202, 0 failures** (date 35, file-system 47, general 24, json 10, node 6, objects-array 31, string 25, url 24).
- CLI error paths verified: invalid JSON → exit 1 with message; unknown arg → exit 1; `--help` prints usage; no-config fallback prints the 3-line rwdx warning then serves.

**Pending handed off**
- This session's changes are uncommitted (rule 6) → `/review uncommitted`, user commits; consider 3.3.0 bump. The audit round was already committed as `ce1310a "current working state"` (2026-12-14 13:56 +0800). (Now recorded in Pending mission #1.)

**Failed / abandoned**
- None. First smoke run had one failing assertion — a trailing-slash comparison in the test itself (`sample-directory/` vs returned `sample-directory`), fixed in the test; not a server bug.
- `npx @modelcontextprotocol/inspector` not run (manual UI); the automated stdio client smoke test covers the same protocol surface — left as an optional follow-up.

---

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
