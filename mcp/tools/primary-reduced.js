/**
 * PRIMARY REDUCED TOOLSET — the curated default for the MCP server.
 *
 * Selected 2026-12-14 (see current-agenda.md session log) from the full catalog
 * in `secondary-all-tools.js` (116 descriptors, 105 registered when unrestricted).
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
  // --- Date: only deterministic math I'd get wrong unaided (5)
  "create-tz-schedule-object",
  "get-offset-minutes-for-timezone",
  "to-local-business-time-zone",
  "to-iso-zero-offset",
  "get-date-range-objects",

  // --- File system: the permission-gated sandbox core (14)
  "get-user-allowed-paths",       // see my own sandbox
  "check-dir-path-permissions",   // pre-flight before acting
  "read-file",
  "write-file",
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

  // --- Node: sandboxed execution (2)
  "run-system-command",
  "spawn-on-child-process",

  // --- JSON: salvage malformed payloads (1)
  "parse-validated-json",

  // --- Objects/arrays: deterministic bulk data ops (4)
  "deep-merge",
  "sort-objects-by-prop-name",
  "filter-unlisted-objects",
  "get-all-object-keys",

  // --- URL: decomposition/encoding — my #2 silent-error zone (5)
  "url-to-query-string-object",
  "object-to-query-string",
  "query-string-to-object",
  "get-domain",
  "check-sub-domain"              // documented substring matching: advisory only
];

export default PRIMARY_TOOL_NAMES;
