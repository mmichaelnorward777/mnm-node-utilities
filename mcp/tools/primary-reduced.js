/**
 * PRIMARY REDUCED TOOLSET — the curated default for the MCP server.
 *
 * Selected 2026-12-14 (see current-agenda.md session log), extended 2026-12-16/18,
 * from the full catalog in `secondary-all-tools.js` (169 descriptors + 8 added
 * by the callback registry = 177 total; 165 registrable when unrestricted).
 *
 * Selection principle: a tool earns a slot ONLY if it
 *   1. does something an agent gets WRONG unaided (deterministic date/TZ/URL
 *      math, large-array sorting/dedup),
 *   2. touches the world (permission-gated fs/exec — the library's product), or
 *   3. provides entropy or validated salvage the model cannot synthesize
 *      (UUIDs, random numbers, malformed-JSON parsing).
 *
 * Everything else was dropped: pure string/case transforms (native LLM
 * competence), duplicate or subsumed helpers, whole-table dumps (`mime-types`),
 * `create-json-file-object` (returns methods — not callable over MCP), and the
 * callback subsystem (`register-callback` accepts arbitrary code — opt in via
 * `--toolset all` or a custom toolset JSON file when that's intended).
 *
 * Names MUST match descriptor `urlName`s. Edit this list (or pass a custom
 * toolset file) to shape the server's surface.
 */
export const PRIMARY_TOOL_NAMES = [
  // --- Date: only deterministic math I'd get wrong unaided (8)
  "create-tz-schedule-object",
  "get-offset-minutes-for-timezone",
  "to-local-business-time-zone",
  "to-iso-zero-offset",
  "get-date-range-objects",
  "add-subtract-date",              // TZ/DST-safe arithmetic (mission #7) — naive ms math is wrong
  "add-business-days",              // weekend/holiday stepping — miscounted unaided
  "next-runs",                      // cron next-fire across DST — the canonical LLM-wrong case

  // --- File system: the permission-gated sandbox core (18)
  "get-user-allowed-paths",       // see my own sandbox
  "check-dir-path-permissions",   // pre-flight before acting
  "read-file",
  "write-file",
  "append-file",                  // JSONL logs without read-modify-write
  "search-in-files",              // THE gap: content search through the server
  "find-files-by-pattern",        // glob discovery (pairs with search)
  "tree",                         // structural overview in one gated call (mission #11)
  "file-exists",
  "get-file-object",              // type/parent/size in one call
  "readdir",
  "get-all-files-recursively",
  "mkdir",
  "delete-file",
  "delete-dir",
  "delete-all-in-dir-path",       // the one bulk cleanup (sub-cases dropped)
  "get-file-size",
  "get-mime-type",

  // --- General: entropy only — I simulate randomness badly (2)
  "generate-uuid",
  "get-random-number",

  // --- Node: sandboxed execution (1)
  // spawn-on-child-process demoted to opt-in (2026-12-16): fork() with no
  // tracked children and no kill path is a zombie factory over MCP; opt in
  // via --toolset all or a custom toolset file when that's intended.
  "run-system-command",

  // --- Hash: uncomputable-by-LLM digest work — download verification/dedupe (1)
  "hash-file",                    // (hash-string lives in the secondary set)

  // --- Statistics: arithmetic an LLM miscomputes (2)
  "statistics",                   // mean/median/mode/variance/stdDev — mis-sums unaided
  "shannon-entropy",              // bits/symbol — "is this random/a secret?" (uncomputable)

  // --- Git: repo visibility without the write vectors (1)
  "git-read-only",

  // --- JSON: salvage malformed payloads (1)
  "parse-validated-json",

  // --- Objects/arrays: deterministic bulk data ops (4)
  "deep-merge",
  "sort-objects-by-prop-name",
  "filter-unlisted-objects",
  "get-all-object-keys",

  // --- Data shaping: relational/grouping ops wrong at scale (4)
  "group-by",                     // group objects by a field
  "aggregate",                    // group + sum/avg/count (LLMs mis-reduce)
  "join",                         // relational join — misaligned unaided
  "compact",                      // prune nulls/empties (also context-saving)

  // --- URL: decomposition/encoding — my #2 silent-error zone (5)
  "url-to-query-string-object",
  "object-to-query-string",
  "query-string-to-object",
  "get-domain",
  "check-sub-domain",             // documented substring matching: advisory only

  // --- Semver: range/prerelease precedence is a silent-error zone (2)
  "compare-versions",             // spec §11 prerelease precedence — models get -beta vs release wrong
  "satisfies-range",              // ^ ~ x-range hyphen union + prerelease tuple rule

  // --- String: best-effort HTML→text extraction (1)
  "strip-html",                   // models can't reliably strip markup unaided and fetch-url returns raw HTML by default

  // --- Mission #11 additions (3)
  "to-csv",                       // correct quoting/escaping (inverse of parse-csv) — error-prone unaided
  "format-number",                // Intl locale/currency/percent rules — mis-grouped unaided
  "contrast-ratio"                // exact WCAG luminance math + pass thresholds — not reliably computable

];

export default PRIMARY_TOOL_NAMES;
