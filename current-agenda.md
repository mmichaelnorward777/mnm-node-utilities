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
| `mcp/tools/secondary-all-tools.js` | The full MCP tool-descriptor catalog: `getMcpTools(z, utils)` → 116 descriptors `{urlName,title,description,inputSchema,outputSchema,metadata.group,handler,isSync?}`. **Host injects zod as `z`.** Moved here from root `tools.js` (2026-12-14); `index.js` still re-exports it as `getMcpTools`. Schemas = published intent. |
| `mcp/tools/primary-reduced.js` | `PRIMARY_TOOL_NAMES` — the curated 33-tool DEFAULT toolset for the server (see 2026-12-14 "latest" log entry for selection rationale). Editable. |
| `callbacks-registry.js` | `initializeCallbackRegistry(utils, mcpTools, z)`: adds 5 registry tools (register/get/remove/list/clear) + rewires `moderator`/`debounce`/`waitForCondition` to callback IDs. |
| `helpers/error-handler.js` | Trivial `JSON.stringify` error wrapper. |
| `helpers/get-safe-writable-paths.js` | Auto-detects safe writable paths (home, appdata, secondary drives, volumes) — used when `userAllowedPaths` is empty; results get `rwdx`. |
| `docs/*.md` | Per-module API docs; `docs/mcp.md` = MCP tool catalog + host contract. `README.md` mirrors module docs. |
| `mcp/TOOLS.md` | Tool-by-tool usage guide for the server: the 33 primary tools (args + returns + permission needs), what `--toolset all` adds, custom toolset files, urlName discovery snippet. |
| `test/` | Per-suite scripts using `test/test-runner.js`; run via `npm run test-date|test-file-system|test-general-utils|test-json-utils|test-node-utils|test-objects-array-utils|test-string-utils|test-url-utils`. Scratch dirs under `test/sample-directory/`. |
| `development/` | **Unused WIP** (its README says so): `classes/event`, `classes/process`, `miscs/get-geo-tz.js` — needs external deps (luxon, geo-tz, Playwright), broken imports. Out of scope. |
| `node-utils-old.js` | Archived predecessor, not imported. |
| `current-agenda.md` | This file — session state, rules, map, log. |
| `mcp/` | Standalone stdio MCP server (`server.js`) hosting `../index.js` + `./tools/secondary-all-tools.js` — transport/registration/config only, zero tool-logic duplication. Allowed paths via `--allowed-paths`/`--config <json-file>`/`MNM_ALLOWED_PATHS`/`MNM_CONFIG` (that precedence; file = bare array or `{userAllowedPaths:[...]}`, parsed as data). Toolset via `--toolset primary|all|<json>`/`MNM_TOOLSET` (default `primary` = 33 tools; `all` = 105). Owns `@modelcontextprotocol/sdk` + `zod` in `mcp/package.json` (root stays dependency-free; root `files` allowlist excludes the server but ships `mcp/tools/secondary-all-tools.js`). `npm test` (from `mcp/`) runs the end-to-end stdio smoke test. See `mcp/README.md`. |

## Pending / Next Missions

### 1. (PENDING) — Housekeeping from the 2026-12-14 audit + mcp rounds
- The audit round was committed as `ce1310a "current working state"`; the **mcp round (this session) is uncommitted** → suggest `/review uncommitted`, then let the user commit.
- Consider `package.json` version bump (e.g. 3.3.0 — intentional behavior changes: `getRandomNumber` range, bulk-delete `recursive` defaults, `getAppDataDirPath` on Windows, `urlToQueryStringObject` MCP outputSchema now `{ result: Object|null }`, banned-binary matching now normalized basename/case/`.exe`-style extension — see 2026-12-14 "later" log entries). NOTE: the 2026-12-14 (latest) round **moved `tools.js` → `mcp/tools/secondary-all-tools.js`** and switched the server default to the 33-tool primary set; `index.js` still re-exports `getMcpTools` so package-level imports are unaffected, but anyone deep-importing the old path breaks → lean **4.0.0** unless deep imports are declared internal.
- **(NEW, discovered 2026-12-14) `runSystemCommand` `BANNED_FLAGS` value-form bypass** — `BANNED_FLAGS.has(arg)` compares whole tokens, so `--prefix=./elsewhere` / `-t path` with the value attached (npm's `--prefix=x` form) are not caught even though bare `--prefix` is. Same class as the fixed `.exe` ban bypass. **Scheduled as mission 2a below.**

### 2. (PENDING — production-hardening batch, scoped 2026-12-14 end-of-day)

Ordered; each item = goal + design + verification. Items marked 🔴 need a user decision FIRST.

- **2a. `--prefix=` value-form fix** — `BANNED_FLAGS.has(arg.split("=")[0])` (full analysis in mission #1 bullet). Verify: `node-utils` suite green + new tests for `--prefix=x` / `-t=y` rejection, bare forms still rejected.
- **2b. `maxToolInputElements` limit** — pass explicit limit to `new McpServer({...})` (start ~1000 elements); verify: smoke asserts an oversized `tools/call` argument structure is rejected with InvalidParams and the server survives.
- **2c. Graceful shutdown** — `process.on("SIGINT"/"SIGTERM")` → close server/transport → exit 0; double-signal = exit fast. Verify: spawn, signal, assert clean exit code + no stack noise.
- **2d. CI workflow (author locally; user pushes to activate)** — GitHub Actions matrix `windows-latest` + `ubuntu-latest`: root `npm ci` + all 8 suites; `cd mcp && npm ci` + smoke. This is the FIRST real coverage of the Unix `spawn(cmd, args)` no-shell branch in node-utils. File: `.github/workflows/ci.yml` + `.github/dependabot.yml` (npm, both package locations).
- **2e. 🔴 `spawn-on-child-process` decision** — (a) keep primary + rework with tracked children/status/kill, (b) demote to opt-in toolset profile, (c) remove from catalog. Assistant lean: (b). Implementation follows the answer; smoke/docs updated accordingly.
- **2f. 🔴 Auto-safe-paths fallback decision** — (a) keep warn-and-serve, (b) fail boot unless `--allow-auto-paths`. Assistant lean: (b) — matches the repo's fail-closed posture. Implementation: flag + env twin + smoke + docs.
- **2g. Deploy docs** — `mcp/DEPLOYMENT.md`: container pattern (non-root user, read-only rootfs where possible, volumes mounted only at granted paths), systemd unit example, and the honest framing that OS-level isolation is the actual security boundary (permissions = guardrails). Dockerfile authorable here; building it requires docker availability — check before promising a verified build.
- **2h. (deferred, separate project) 🔴 HTTP/streamable transport + bearer auth** — only if user wants remote/shared deployment. Loopback-only verification possible here.

> User note (2026-12-14 end-of-day): this IS the production-grade roadmap from the "is this production-grade?" assessment — do not drop items when reordering; 2d's CI matrix doubles as the first real Unix-branch test coverage.

### 3. (PENDING, user-requested 2026-12-14) — Capability additions to the tool catalog

Survivors of the "what does an agent whose only world-access is this server need" filter (things rich-harness agents like Kilo already have natively were rejected — every tool costs client context). All zero-npm-dependency. Workflow for each: descriptor in `mcp/tools/secondary-all-tools.js` → decide primary membership in `mcp/tools/primary-reduced.js` → docs + smoke (the smoke test pins the default set to the array, so it stays honest automatically).

- **4a. `search-in-files`** — THE gap: minimal clients can't search content through the server at all today. Goal: regex search over a permission-gated tree. Constraints: zero-dep (`RegExp` + `fs`), `r` permission, bounded output. Design: `{ path, pattern, filePattern?, caseSensitive?, contextLines?, maxMatches?=200, maxPerFile?=50 }` → `{ matches: [{ file, line, text, context? }], truncated }`. Verify: new unit tests + smoke call with an over-cap match set asserting `truncated:true` and the caps.
- **4b. `find-files-by-pattern`** — glob discovery (`**/*.js`). Design: `{ root, pattern, excludedDirs? }`; Node ≥22 `fs.globSync` when present, regex-translation fallback for the library's Node-18 floor. Verify: unit tests (star/doublestar/brace-free subset documented) + smoke.
- **4c. `append-file`** — fills the write-API hole (overwrite-only today). Design: mirrors `writeFile` shape + `w` gate; JSONL-friendly. Verify: unit + smoke round-trip (write → append → read).
- **4d. Entropy hardening (correctness, not new tools)** — `generateUuid` gains an `rfc4122` mode via `crypto.randomUUID()` (decide: new default vs opt-in param — lean new param to avoid breaking existing consumers; document the pseudo default); `getRandomNumber` gains crypto path (`crypto.randomInt`). Verify: v4 shape/format tests; range tests unchanged.
- **4e. `hash-string` / `hash-file`** — uncomputable-by-LLM work; download verification/dedupe. Design: `algorithm` restricted to an explicit allowlist (`sha256`, `sha512`, `sha1`, `md5` — not `crypto.getHashes()` wholesale); `hash-file` is `r`-gated, streams the file. Verify: known-vector tests (sha256 of "abc" etc.).
- **4f. `parse-csv` + `base64-encode/decode` (pipeline niche)** — deterministic work agents fumble; justified by the server's data-pipeline use, not general-purpose. CSV: `{ data, delimiter?, quote?, escape?, maxRows? }` → rows; must handle quoted delimiters/newlines (spec-accurate state machine, no deps). Verify: RFC-4180 cases.
- **4g. `fetch-url` with `networkAllowedHosts` — the strategic one, deserves its own design pass.** Goal: extend the permission thesis to the network (the library's whole point); zero-dep via global `fetch`. Design must be fail-closed: allowlist config channel mirroring `userAllowedPaths` (`--allowed-hosts`/`--config` extension / env), **SSRF controls = default-deny localhost/private/link-local ranges, scheme http(s) only, `maxBytes` stream cap, `timeoutMs`, redirect re-validation per hop**, documented DNS-rebinding caveat (pre-resolution check; state the limit honestly). Primary membership: only if the gate ships; never unrestricted. Verify: smoke against a loopback test server asserting allow/deny + redirect-escape rejection.

### 4. (PENDING, user-requested 2026-12-14) — Read-only git tool (allowlisted subcommands + hard filters)

Goal: agents get repo visibility (`status`/`log`/`diff`/`show`) through the server WITHOUT the git write vectors — `runSystemCommand` keeps `git` banned; this is a separate, narrower execution path.

- Design: new module `git-utils.js` (wired via `index.js`, its own doc file) exposing `gitReadOnly({ cwd, subcommand, args })`; `spawn("git", [...forcedFlags, subcommand, ...args])` **without a shell** (no metacharacter surface by construction), `cwd` requires `r` permission.
- Subcommand allowlist (hard, post-normalization): `status, log, diff, show, blame, ls-files, rev-parse, describe` — everything else rejected.
- Forced flags/prefix: `--no-pager -c core.pager=cat --no-ext-diff --no-textconv -c protocol.ext.allow=never`.
- Argument blacklist: `-c`, `--exec-path`, `--git-dir`, `--work-tree`, `--namespace`, `--super-prefix`, `--config*`, `--output*`, `-P/--pickaxe-regex` is fine but `--output=` forms caught.
- Environment: strip all `GIT_*`; set `GIT_CONFIG_GLOBAL`/`GIT_CONFIG_SYSTEM` to null-device values so user/system gitconfig can't inject pagers/external diffs/helpers; pass only `PATH` (+`HOME` only if proven inert).
- Verify (regression suite): blocked-vector tests — `commit`, `log --output=evil.txt`, `-c core.pager=<cmd>`, `--git-dir=`, `GIT_ALTERNATE_OBJECT_DIRECTORIES` env attempt; allowed-vector tests — `status`, short `log`, `diff HEAD`, `show HEAD:README.md`. Must run in the 2d CI matrix (git available on both runners; this is another Unix-branch coverage point).

### 5. (PENDING) — Optional

- Interactive pass with `npx @modelcontextprotocol/inspector node mcp/server.js` (automated stdio smoke covers the same protocol surface; this is for eyeballing).

---

## SESSION LOG (append new dated entries at the TOP; never delete history)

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
