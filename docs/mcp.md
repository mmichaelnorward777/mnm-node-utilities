# MCP Tools

This module provides a set of tools for use with the Model Context Protocol (MCP). Each tool has a standardized structure with `urlName`, `title`, `description`, `inputSchema`, `outputSchema`, and `handler` properties.

## Overview

The MCP Tools module exposes **171 unique utility functions** organized into categories (2026-12-16: hash, gated network fetch, read-only git, and fs search/glob/append added; `create-json-file-object` dropped — non-serializable over MCP. 2026-12-17: **stats-utils** (statistics/percentile/linear-regression/moving-average/shannon-entropy/histogram-bins/bucket-time-series) and **data-utils** (group-by/count-by/aggregate/join/unique-by/partition/chunk/flatten/pick/omit/rename-keys/compact) added (2026-12-19: per-tool entries below; [`docs/stats-utils.md`](stats-utils.md) and [`docs/data-utils.md`](data-utils.md) carry the full library-side contracts). 2026-12-18: **date arithmetic & cron** added — add-subtract-date/dates-between/add-business-days/start-of-week/end-of-week/start-of-month/end-of-month/parse-cron/next-runs, detail in [`docs/date-utils.md`](date-utils.md). 2026-12-18: **semver-utils** added — parse-version/compare-versions/satisfies-range/coerce-version/increment-version, detail in [`docs/semver-utils.md`](semver-utils.md). 2026-12-18: **strip-html** added (best-effort HTML→text, regex not a parser) and `fetch-url` gained `extractText` — detail in [`docs/string-utils.md`](string-utils.md). 2026-12-18 **mission #11** added the codec family `base64-url-encode/-decode`, `hex-encode/-decode`, `base32-encode/-decode` and `extract-regex-all` (String), **number-utils** (`format-number`/`parse-number`, Intl), **table-utils** (`to-csv`/`to-markdown-table`/`format-table`, the parse-csv inverse), **color-utils** (`color-convert`/`contrast-ratio`, WCAG), **jwt-utils** (`decode-jwt`, decode-only) and fs `tree` — detail in the per-module docs below):

| Category | Count | Description |
|----------|-------|-------------|
| Date Utils | 36 | Date/time formatting, parsing, timezone conversion, date ranges, TZ/DST-safe arithmetic, and cron |
| File System Utils | 48 | File/directory operations with permission-based access control, incl. `append-file`, regex `search-in-files`, glob `find-files-by-pattern`, and gated `tree` |
| General Utils | 10 | Common programming utilities (UUID generation — crypto-random `rfc4122` by default —, array processing, debouncing, etc.) |
| JSON Utils | 1 | `parse-validated-json` (the `createJsonFileObject` factory stays library-only — methods don't cross the MCP wire) |
| Node Utils | 3 | Node.js process management and secure command execution |
| Objects/Array Utils | 12 | Object manipulation, sorting, comparison, and filtering |
| String Utils | 17 | String formatting, case conversion, CSV parse/build, base64/base64url/hex/base32 codecs, `strip-html`, `extract-regex-all` |
| URL Utils | 8 | URL parsing, construction, and query string manipulation |
| Hash Utils | 2 | `hash-string` / `hash-file` (allowlisted algorithms, streaming) |
| Network Utils | 1 | `fetch-url` — fail-closed host allowlist + SSRF controls (opt-in only) |
| Git Utils | 1 | `git-read-only` — allowlisted read-only subcommands, shell-free |
| Stats Utils | 7 | Zero-dep descriptive statistics + `shannon-entropy` (see [`docs/stats-utils.md`](stats-utils.md)) |
| Data Utils | 12 | Bulk shaping: group-by/aggregate/join/compact et al. (see [`docs/data-utils.md`](data-utils.md)) |
| Semver Utils | 5 | Parse/compare/satisfies/coerce/increment — semver.org grammar + node-semver ranges (see [`docs/semver-utils.md`](semver-utils.md)) |
| Number Utils | 2 | `format-number` / `parse-number` — Intl locale formatting/parsing (see [`docs/number-utils.md`](number-utils.md)) |
| Table Utils | 3 | `to-csv` / `to-markdown-table` / `format-table` — parse-csv inverse writers (see [`docs/table-utils.md`](table-utils.md)) |
| Color Utils | 2 | `color-convert` (hex↔rgb↔hsl) + `contrast-ratio` (WCAG) (see [`docs/color-utils.md`](color-utils.md)) |
| JWT Utils | 1 | `decode-jwt` — decode-only inspection, no verification (see [`docs/jwt-utils.md`](jwt-utils.md)) |

## Using MCP Tools

Import the `getMcpTools` function from the main index:

```javascript
import getUtilities, { getMcpTools } from 'mnm-node-utilities';

const utilities = getUtilities({
  userAllowedPaths: [/* your allowed paths */]
});

// Get all available tools
const tools = getMcpTools(z, utilities); // z = zod instance from MCP server
```

## Standalone Server

A ready-made stdio MCP server that hosts these tools (without duplicating any
tool logic) ships in the [`mcp/`](../mcp/README.md) folder of this repository.
All MCP-specific dependencies are owned by `mcp/package.json`; the library
itself stays dependency-free.

```bash
cd mcp && npm install
node server.js --allowed-paths '[{"path":"F:/data/workspace","permissions":"rwd"}]'
```

Configuration (`--allowed-paths` inline JSON, `--config <file>`, or the
`MNM_ALLOWED_PATHS` / `MNM_CONFIG` env vars), the toolset selector
(`--toolset primary|all|<json-file>` / `MNM_TOOLSET`, default `primary` — a
curated 53-tool agent set; `all` exposes the full 165-tool catalog), the isSync
registration contract, and the **fail-closed boot** rule (the server refuses to
start without explicit path grants unless `--allow-auto-paths` /
`MNM_ALLOW_AUTO_PATHS=1` is passed — the auto-safe-paths fallback grants FULL
`rwdx` and must be an operator decision) are documented in
[`mcp/README.md`](../mcp/README.md). Network gating for `fetch-url`
(`--allowed-hosts` / config `networkAllowedHosts` / `MNM_ALLOWED_HOSTS`,
default deny) is documented in [`docs/network-utils.md`](network-utils.md). A
tool-by-tool usage guide organized by what actually gets registered is in
[`mcp/TOOLS.md`](../mcp/TOOLS.md), and container/systemd deployment posture
(with the honest guardrail-vs-boundary framing) in
[`mcp/DEPLOYMENT.md`](../mcp/DEPLOYMENT.md). The server caps tool-input size
(`maxToolInputElements: 1000`) and shuts down gracefully on SIGINT/SIGTERM.
Transport is selectable: **stdio** (default) or the MCP **Streamable HTTP**
transport (`--transport streamable-http`, `--http-host`/`--http-port`, loopback
by default) with **fail-closed bearer auth** — a token (`--bearer-token`/
`MNM_BEARER_TOKEN`) is required and there is no unauthenticated HTTP mode
(detail in [`mcp/README.md`](../mcp/README.md)).
Every registered tool also publishes standard MCP `annotations`
(`readOnlyHint`/`destructiveHint`/`idempotentHint`/`openWorldHint`) so clients
can auto-allow read-only tools and prompt on mutating/code-executing ones; the
classification is centralized in
[`mcp/tools/tool-annotations.js`](../mcp/tools/tool-annotations.js) and a
descriptor may override it via `metadata.annotations`.

The standalone server also exposes **MCP resources** — `mnm://allowed-paths`,
`mnm://config` (secret-free posture), and the permission-gated
`mnm://tree/{path}` template (URI = `encodeURIComponent(dir)`; listing shows
only read-granted roots, every read re-checks the grant) — and streams standard
`notifications/progress` on calls that carry a progress token while
`search-in-files`, `get-all-files-recursively`, and the `delete-all-*` tools
walk/delete. `search-in-files` and `find-files-by-pattern` support an optional
`cursor` continuation for paging past the caps. Detail:
[`mcp/README.md`](../mcp/README.md).

The full descriptor catalog lives at
[`mcp/tools/secondary-all-tools.js`](../mcp/tools/secondary-all-tools.js)
(moved out of the repository root on 2026-12-14); the main `index.js` still
re-exports it as `getMcpTools`, so the import example above is unchanged.

---

## Date Utils

### 1. `formattedDate`

Formats a date object into a string in the format MM-DD-YYYY.

- **Tool Name:** `formatted-date`
- **Arguments:**
  - `date` (`string`, optional): A date string (defaults to current date)
- **Returns:** `string` - Formatted date (e.g., `'05-23-2023'`)

### 2. `getDateTimeObject`

Parses various input formats into a standard JavaScript Date object.

- **Tool Name:** `get-date-time-object`
- **Arguments:**
  - `dateInput` (`string`): Date object, number (Unix timestamp), or string (e.g., `'2023-05-05'`)
- **Returns:** `Date` - A valid JavaScript Date object

### 3. `dateTimeObject`

Extracts detailed components of a date and time.

- **Tool Name:** `date-time-object`
- **Arguments:**
  - `date` (`string`, optional): Input date (Date object, string, or number)
- **Returns:** `Object` - `{ day, month, year, date, time }`

### 4. `getTimeElapsed`

Calculates the time difference between two timestamps.

- **Tool Name:** `get-time-elapsed`
- **Arguments:**
  - `time1` (`number`): First timestamp in milliseconds
  - `time2` (`number`): Second timestamp in milliseconds
- **Returns:** `Object` - `{ timeElapsed, momentsPassed }`

### 5. `createZuluStartDate`

Reinterprets the local time components of the input date as UTC (Zulu) time — the same wall-clock reading with a `+00:00` offset.

- **Tool Name:** `create-zulu-start-date`
- **Arguments:**
  - `date` (`string`): The local date object (Date)
- **Returns:** `Date` - New Date object set to UTC +00:00

### 6. `getOffsetMinutesForTimezone`

Calculates the timezone offset in minutes relative to UTC.

- **Tool Name:** `get-offset-minutes-for-timezone`
- **Arguments:**
  - `timeZone` (`string`): IANA timezone identifier (e.g., `'UTC'`, `'America/New_York'`)
- **Returns:** `number` - Offset in minutes (e.g., 0 for UTC, -300 for EST)

### 7. `toISOZeroOffset`

Converts a local date/time to an ISO string with a zero offset (+00:00).

- **Tool Name:** `to-iso-zero-offset`
- **Arguments:**
  - `input` (`string`): The date to convert (Date object or string)
  - `tz` (`string`): Target timezone (e.g., `'Europe/Dublin'`)
- **Returns:** `string` | `null` - ISO string ending in +00:00

### 8. `getHourlyDuration`

Breaks down total minutes into hours and remaining minutes.

- **Tool Name:** `get-hourly-duration`
- **Arguments:**
  - `numOfMinutes` (`number`): Total minutes
- **Returns:** `Object` - `{ hours, minutes }`

### 9. `getDurationInMinutes`

Calculates the duration in minutes between two date objects.

- **Tool Name:** `get-duration-in-minutes`
- **Arguments:**
  - `dateObj1` (`string`): End date (Date)
  - `dateObj2` (`string`): Start date (Date)
- **Returns:** `number` - Difference in minutes (can be negative)

### 10. `localDateToSelectedTimeZone`

Converts a date from the local system timezone to a target IANA timezone.

- **Tool Name:** `local-date-to-selected-time-zone`
- **Arguments:**
  - `date` (`string`): The date in local time (Date)
  - `selectedTimeZone` (`string`): Target IANA timezone
- **Returns:** `Date` - Date in the selected timezone

### 11. `getFormattedTime`

Formats a date into a 12-hour time string with AM/PM.

- **Tool Name:** `get-formatted-time`
- **Arguments:**
  - `date` (`string`): The date object (Date)
- **Returns:** `string` - Formatted time (e.g., `'03:05 PM'`)

### 12. `getIsoFormattedTime`

Formats time components into an ISO-like time string with zero-padding.

- **Tool Name:** `get-iso-formatted-time`
- **Arguments:**
  - `hours` (`number`): Hour (0-23)
  - `minutes` (`number`): Minute (0-59)
  - `seconds` (`number`): Second (0-59)
- **Returns:** `string` - ISO formatted time (e.g., `'01:05:09'`)

### 13. `fixTimeStr`

Normalizes a time string (e.g., `'3:05PM'` → `'03:05 PM'`).

- **Tool Name:** `fix-time-str`
- **Arguments:**
  - `timeStr` (`string`): Raw time string
- **Returns:** `string` - Normalized time string

### 14. `getCurrentMonthByIndex`

Returns the full name of a month by its 0-indexed integer.

- **Tool Name:** `get-current-month-by-index`
- **Arguments:**
  - `monthIndex` (`number`): Month index (0 = January, 11 = December)
- **Returns:** `string` - Full month name (e.g., `'May'`)

### 15. `getNextMonth`

Returns a Date object for the 1st day of the next month.

- **Tool Name:** `get-next-month`
- **Arguments:**
  - `date` (`string`): The reference date (Date)
- **Returns:** `Date` - First day of next month

### 16. `getPrevMonth`

Returns a Date object for a day in the previous month.

- **Tool Name:** `get-prev-month`
- **Arguments:**
  - `date` (`string`): The reference date (Date)
- **Returns:** `Date` - Date in previous month

### 17. `getNumberOfDaysOfMonth`

Calculates the number of days in the month (handles leap years).

- **Tool Name:** `get-number-of-days-in-month`
- **Arguments:**
  - `date` (`string`): Any date in the month of interest (Date)
- **Returns:** `number` - Number of days (28, 30, 31)

### 18. `getFormattedDateStr`

Formats a date into a readable string (e.g., `'May 5, 2023'`).

- **Tool Name:** `get-formatted-date-str`
- **Arguments:**
  - `date` (`string`): The date object (Date)
- **Returns:** `string` - Formatted date string

### 19. `toLocalBusinessTimeZone`

Converts a UTC date to the local business timezone.

- **Tool Name:** `to-local-business-time-zone`
- **Arguments:**
  - `date` (`string`): A date object, typically UTC (Date)
  - `businessTimeZone` (`string`): Target IANA timezone
- **Returns:** `Date` - Date adjusted to business timezone

### 20. `createTzScheduleObject`

Creates a comprehensive timezone schedule object with ISO formats.

- **Tool Name:** `create-tz-schedule-object`
- **Arguments:**
  - `scheduledDate` (`string`): Date part (string or Date)
  - `timeOfDay` (`string`): Time part (e.g., `'10:00:00'`)
  - `timeZone` (`string`): Business IANA timezone
- **Returns:** `Object` - Full schedule object with ISO strings, date/time components

### 21. `getISOFormattedDate`

Formats a date into YYYY-MM-DD format.

- **Tool Name:** `get-iso-formatted-date`
- **Arguments:**
  - `date` (`string`): The date object (Date)
- **Returns:** `string` - ISO date string (e.g., `'2023-05-05'`)

### 22. `createDateRangeObject`

Creates an object representing a date range with formatted dates.

- **Tool Name:** `create-date-range-object`
- **Arguments:**
  - `date` (`string`): Start date (Date)
  - `lastDate` (`string` | `null`, optional): End date (defaults to first day of next month)
- **Returns:** `Object` - `{ formattedStartDate, formattedEndDate, nextMonthDateObject }`

### 23. `checkDateFlow`

Determines if a date range is moving forward or backward.

- **Tool Name:** `check-date-flow`
- **Arguments:**
  - `startDate` (`string`): Start of range
  - `endDate` (`string`): End of range
- **Returns:** `'forward'` | `'backward'`

### 24. `getForwardDateRangeObjects`

Generates an array of date range objects (forward direction).

- **Tool Name:** `get-forward-date-range-objects`
- **Arguments:**
  - `startDate` (`string`): Start of range
  - `endDate` (`string`): End of range
- **Returns:** `Array` - Array of date range objects

### 25. `getBackwardDateRangeObjects`

Generates an array of date range objects (backward direction, reversed).

- **Tool Name:** `get-backward-date-range-objects`
- **Arguments:**
  - `startDate` (`string`): The later date
  - `endDate` (`string`): The earlier date
- **Returns:** `Array` - Reversed array of date range objects

### 26. `getDateRangeObjects`

Automatically determines direction and returns appropriate range objects.

- **Tool Name:** `get-date-range-objects`
- **Arguments:**
  - `startDate` (`string`): Start date
  - `endDate` (`string`): End date
- **Returns:** `Array` - Array of date range objects

### 27. `getDateRangeObjectsWithIsoZeroOffset`

Similar to getDateRangeObjects with ISO zero-offset strings (+00:00).

- **Tool Name:** `get-date-range-objects-with-iso-zero-offset`
- **Arguments:**
  - `startDate` (`string`): Start of range
  - `endDate` (`string`): End of range
  - `timeZone` (`string`): Target timezone for offset calculation
- **Returns:** `Array` - Objects with `ztzStartDate` and `ztzEndDate`

**Date arithmetic & cron (mission #7, 2026-12-18)** — DST-correct math; full
contracts (wall-clock units vs absolute units, gap normalization, earlier-side
ambiguity, bare-string-as-wall-time) in [`docs/date-utils.md`](date-utils.md).

### 28. `addSubtractDate`

Calendar-correct arithmetic in an IANA zone. day/week/month/quarter/year
preserve wall-clock time of day across DST; month math clamps day-of-month
(Jan-31 + 1 month → Feb-28/29); hour-and-below add real elapsed time.

- **Tool Name:** `add-subtract-date` **(primary)**
- **Arguments:**
  - `date` (`string|number`, optional): Start (default now). Bare ISO string = wall time in `timeZone`; offset/Z strings and epoch numbers are exact instants
  - `amount` (`integer`): Signed amount; negative subtracts
  - `unit` (`enum`): millisecond|second|minute|hour|day|week|month|quarter|year
  - `timeZone` (`string`, optional): IANA zone (default: server host zone)
- **Returns:** `Object` - `{ statusOk, iso, epochMs, timeZone, local{…}, timeOfDayExisted }`; `statusOk:false` + `message` on bad input

### 29. `datesBetween`

Signed count of full units between two dates; calendar units measure wall-date
distance, absolute units real elapsed time (09:00→09:00 across spring-forward
= 1 day but 23 hours).

- **Tool Name:** `dates-between`
- **Arguments:**
  - `from` (`string|number`), `to` (`string|number`): Bounds (bare ISO = wall time in zone)
  - `unit` (`enum`, default `day`), `timeZone` (`string`, optional)
- **Returns:** `Object` - `{ statusOk, unit, value }` (negative when `to` precedes `from`)

### 30. `addBusinessDays`

Signed business-day shift (Mon–Fri), skipping optional holidays and keeping
time of day. The start day itself never counts.

- **Tool Name:** `add-business-days` **(primary)**
- **Arguments:**
  - `date` (`string|number`, optional): Start (default now)
  - `days` (`integer`): Signed business-day count
  - `holidays` (`Array<string>`, optional): ISO dates (`YYYY-MM-DD` = local date in zone) to skip
  - `timeZone` (`string`, optional)
- **Returns:** `Object` - same envelope as `add-subtract-date`

### 31. `startOfWeek`

First instant (00:00:00.000 wall) of the week containing the date.

- **Tool Name:** `start-of-week`
- **Arguments:**
  - `date` (`string|number`, optional), `timeZone` (`string`, optional)
  - `weekStartsOn` (`integer 0–6`, default 0): First day of week (0 = Sunday)
- **Returns:** `Object` - date envelope, `local` at the week boundary

### 32. `endOfWeek`

Last instant (23:59:59.999 wall) of the week containing the date.

- **Tool Name:** `end-of-week`
- **Arguments:** same as `start-of-week`
- **Returns:** `Object` - date envelope at the week's last moment

### 33. `startOfMonth`

First instant (1st, 00:00:00.000 wall) of the month containing the date.

- **Tool Name:** `start-of-month`
- **Arguments:**
  - `date` (`string|number`, optional), `timeZone` (`string`, optional)
- **Returns:** `Object` - date envelope at the month's start

### 34. `endOfMonth`

Last instant (last day, 23:59:59.999 wall) of the month — leap-safe.

- **Tool Name:** `end-of-month`
- **Arguments:**
  - `date` (`string|number`, optional), `timeZone` (`string`, optional)
- **Returns:** `Object` - date envelope at the month's end

### 35. `parseCron`

Parse a Vixie 5-field cron expression: `*`, numbers, `a-b` ranges (no wrap),
lists, `*/n` and `a-b/n` steps, `JAN–DEC`/`SUN–SAT` names, dayOfWeek `7` =
Sunday (`5-7` → Fri/Sat/Sun).

- **Tool Name:** `parse-cron`
- **Arguments:**
  - `expression` (`string`): e.g. `"*/15 9-17 * * 1-5"`
- **Returns:** `Object` - `{ statusOk, expression, minute[], hour[], dayOfMonth[], month[], dayOfWeek[], domRestricted, dowRestricted }` (Vixie OR-semantics when both day fields restricted)

### 36. `nextRuns`

Up to 1000 upcoming fire times of a cron expression in an IANA zone —
DST-correct: labels inside a spring-forward gap never fire; a repeated
fall-back label fires once at the earlier instant.

- **Tool Name:** `next-runs` **(primary)**
- **Arguments:**
  - `expression` (`string`), `timeZone` (`string`, optional — default host zone)
  - `count` (`integer 1–1000`, default 5), `after` (`string|number`, default now)
- **Returns:** `Object` - `{ statusOk, expression, timeZone, runs[{ iso, epochMs, local }] }`; impossible expressions return zero runs with a `message`

---

## File System Utils

**Security Note:** All file system operations enforce permission-based access control. Each operation checks if the target path falls within user-allowed paths with the required permission type.

### 1. `getUserAllowedPathsByPermissionType`

Returns paths that grant a specific permission type.

- **Tool Name:** `get-user-allowed-paths-by-permission-type`
- **Arguments:**
  - `permissionType` (`string`): Permission to filter by (`'read'`, `'write'`, `'delete'`, `'execute'`)
- **Returns:** `Array` - Permission objects with requested permission set to true

### 2. `getUserAllowedPaths`

Returns all allowed paths configured for the user.

- **Tool Name:** `get-user-allowed-paths`
- **Arguments:** None
- **Returns:** `Array` - Permission objects with path, read, write, delete, execute properties

### 3. `getUserFsPermission`

Determines if a path falls within allowed paths and returns permissions.

- **Tool Name:** `get-user-fs-permission`
- **Arguments:**
  - `dirPath` (`string`): Path to check
- **Returns:** `Object` | `null` - Permission object or null

### 4. `checkDirPathPermissions`

Checks if a path has a specific permission.

- **Tool Name:** `check-dir-path-permissions`
- **Arguments:**
  - `dirPath` (`string`): Path to check
  - `permissionType` (`string`): Permission to check (`'read'`, `'write'`, etc.)
- **Returns:** `boolean` - True if allowed and has permission

### 5. `baseName`

Returns the last portion of a path (like `path.basename`).

- **Tool Name:** `base-name`
- **Arguments:**
  - `fileName` (`string`): Path to process
  - `suffix` (`string`, optional): Suffix to remove
- **Returns:** `string` - Base name of the file

### 6. `fileExists`

Checks if a file or directory exists at the given path.

- **Tool Name:** `file-exists`
- **Arguments:**
  - `path` (`string`): Path to check
- **Returns:** `boolean` - True if exists

### 7. `isFile`

Checks if the given path is a file.

- **Tool Name:** `is-file`
- **Arguments:**
  - `path` (`string`): Path to check
- **Returns:** `boolean` - True if file

### 8. `isDirectory`

Checks if the given path is a directory.

- **Tool Name:** `is-directory`
- **Arguments:**
  - `path` (`string`): Path to check
- **Returns:** `boolean` - True if directory

### 9. `getParentDir`

Returns the parent directory of a file path.

- **Tool Name:** `get-parent-dir`
- **Arguments:**
  - `path` (`string`): File path
- **Returns:** `string` | `null` - Parent directory path

### 10. `getFileExt`

Returns the file extension (including the dot).

- **Tool Name:** `get-file-ext`
- **Arguments:**
  - `path` (`string`): File path
- **Returns:** `string` - Extension (e.g., `'.txt'`)

### 11. `readdir`

Asynchronously reads directory contents.

- **Tool Name:** `readdir`
- **Arguments:**
  - `path` (`string`): Directory path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ status, result, message, data }`

### 12. `readdirSync`

Synchronously reads directory contents.

- **Tool Name:** `readdir-sync`
- **Arguments:**
  - `path` (`string`): Directory path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ status, result, message, data }`

### 13. `mkdir`

Asynchronously creates a directory.

- **Tool Name:** `mkdir`
- **Arguments:**
  - `path` (`string`): Directory path
  - `recursive` (`boolean`, optional): Create parent directories (default: `true`)
- **Returns:** `Object` - `{ status, result, message }`

### 14. `mkdirSync`

Synchronously creates a directory.

- **Tool Name:** `mkdir-sync`
- **Arguments:**
  - `path` (`string`): Directory path
  - `recursive` (`boolean`, optional): Create parent directories (default: `true`)
- **Returns:** `Object` - `{ status, result, message }`

### 15. `deleteDir`

Asynchronously deletes a directory.

- **Tool Name:** `delete-dir`
- **Arguments:**
  - `path` (`string`): Directory path
  - `recursive` (`boolean`, optional): Delete recursively (default: `true`)
- **Returns:** `Object` - `{ status, result, message }`

### 16. `deleteDirSync`

Synchronously deletes a directory.

- **Tool Name:** `delete-dir-sync`
- **Arguments:**
  - `path` (`string`): Directory path
  - `recursive` (`boolean`, optional): Delete recursively (default: `true`)
- **Returns:** `Object` - `{ status, result, message }`

### 17. `readFile`

Asynchronously reads file content.

- **Tool Name:** `read-file`
- **Arguments:**
  - `path` (`string`): File path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ result, status, message, data }`

### 18. `readFileSync`

Synchronously reads file content.

- **Tool Name:** `read-file-sync`
- **Arguments:**
  - `path` (`string`): File path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ result, status, message, data }`

### 19. `writeFile`

Asynchronously writes data to a file.

- **Tool Name:** `write-file`
- **Arguments:**
  - `path` (`string`): File path
  - `content` (`string`): Data to write
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ result, status, message }`

### 20. `writeFileSync`

Synchronously writes data to a file.

- **Tool Name:** `write-file-sync`
- **Arguments:**
  - `path` (`string`): File path
  - `content` (`string`): Data to write
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ result, status, message }`

### 21. `deleteFile`

Asynchronously deletes a file.

- **Tool Name:** `delete-file`
- **Arguments:**
  - `path` (`string`): File path
- **Returns:** `Object` - `{ status, result, message }`

### 22. `deleteFileSync`

Synchronously deletes a file.

- **Tool Name:** `delete-file-sync`
- **Arguments:**
  - `path` (`string`): File path
- **Returns:** `Object` - `{ result, status, message }`

### 23. `getFileSize`

Gets the size of a file in bytes.

- **Tool Name:** `get-file-size`
- **Arguments:**
  - `path` (`string`): File path
- **Returns:** `number` | `boolean` - Size in bytes, or false if not found

### 24. `isFileEmpty`

Asynchronously checks if a file is empty.

- **Tool Name:** `is-file-empty`
- **Arguments:**
  - `path` (`string`): File path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `boolean` - True if empty

### 25. `isFileEmptySync`

Synchronously checks if a file is empty.

- **Tool Name:** `is-file-empty-sync`
- **Arguments:**
  - `path` (`string`): File path
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `boolean` - True if empty

### 26. `isDirectoryEmpty`

Asynchronously checks if a directory is empty.

- **Tool Name:** `is-directory-empty`
- **Arguments:**
  - `path` (`string`): Directory path
- **Returns:** `boolean` - True if empty

### 27. `isDirectoryEmptySync`

Synchronously checks if a directory is empty.

- **Tool Name:** `is-directory-empty-sync`
- **Arguments:**
  - `path` (`string`): Directory path
- **Returns:** `boolean` - True if empty

### 28. `getAllFilesFromDirectory`

Asynchronously retrieves files in a directory, optionally filtered by extension.

- **Tool Name:** `get-all-files-from-directory`
- **Arguments:**
  - `path` (`string`): Directory path
  - `extension` (`string`, optional): Extension filter (e.g., `'.txt'`)
- **Returns:** `Array` - Array of filenames

### 29. `getAllFilesFromDirectorySync`

Synchronously retrieves files in a directory.

- **Tool Name:** `get-all-files-from-directory-sync`
- **Arguments:**
  - `path` (`string`): Directory path
  - `extension` (`string`, optional): Extension filter
- **Returns:** `Array` - Array of filenames

### 30. `getAllDirsFromDirectory`

Asynchronously retrieves subdirectories in a directory.

- **Tool Name:** `get-all-dirs-from-directory`
- **Arguments:**
  - `path` (`string`): Directory path
- **Returns:** `Array` - Array of subdirectory names

### 31. `getAllDirsFromDirectorySync`

Synchronously retrieves subdirectories in a directory.

- **Tool Name:** `get-all-dirs-from-directory-sync`
- **Arguments:**
  - `path` (`string`): Directory path
- **Returns:** `Array` - Array of subdirectory names

### 32. `getAllFilesRecursively`

Asynchronously retrieves all files in a directory tree.

- **Tool Name:** `get-all-files-recursively`
- **Arguments:**
  - `path` (`string`): Root directory
  - `excludedFolders` (`Array<string>`, optional): Folders to skip
- **Returns:** `Array` - File objects with name, parentDir, fileType, path

### 33. `getAllFilesRecursivelySync`

Synchronously retrieves all files in a directory tree.

- **Tool Name:** `get-all-files-recursively-sync`
- **Arguments:**
  - `path` (`string`): Root directory
  - `excludedFolders` (`Array<string>`, optional): Folders to skip
- **Returns:** `Array` - File objects with name, parentDir, fileType, path

### 34. `getMimeType`

Gets the MIME type for a file based on its extension.

- **Tool Name:** `get-mime-type`
- **Arguments:**
  - `file` (`string`): File path or filename
- **Returns:** `string` - MIME type (e.g., `'image/png'`)

### 35. `getFileExtensionsByMimeType`

Gets all file extensions for a MIME type.

- **Tool Name:** `get-file-extensions-by-mime-type`
- **Arguments:**
  - `mimeType` (`string`): MIME type (e.g., `'image/png'`)
- **Returns:** `Array<string>` - Array of extensions

### 36. `getSpecifiedExt`

Finds the first extension from a list that appears in the URL.

- **Tool Name:** `get-specified-ext`
- **Arguments:**
  - `url` (`string`): URL or filename
  - `fileExtensions` (`Array<string>`): Extensions to check
- **Returns:** `string` - First matching extension

### 37. `createDirPath`

Asynchronously creates a directory path if it does not exist.

- **Tool Name:** `create-dir-path`
- **Arguments:**
  - `pathParts` (`Array<string>`): Path parts to join and create
- **Returns:** `string` - Created directory path

### 38. `deleteAllFilesInDirPath`

Asynchronously deletes all files in a directory.

- **Tool Name:** `delete-all-files-in-dir-path`
- **Arguments:**
  - `path` (`string`): Root directory
  - `recursive` (`boolean`, optional): Delete in subdirectories (default: `false`)
- **Returns:** `Object` - `{ status, result, message }`

### 39. `deleteAllDirsInDirPath`

Asynchronously deletes all subdirectories in a directory.

- **Tool Name:** `delete-all-dirs-in-dir-path`
- **Arguments:**
  - `path` (`string`): Root directory
- **Returns:** `Object` - `{ status, result, message }`

### 40. `deleteAllInDirPath`

Asynchronously deletes all files and directories inside a directory.

- **Tool Name:** `delete-all-in-dir-path`
- **Arguments:**
  - `path` (`string`): Root directory
- **Returns:** `Object` - `{ result, status, message }`

### 41. `deleteAllEmptyFilesInDirectory`

Asynchronously deletes all empty files in a directory.

- **Tool Name:** `delete-all-empty-files-in-directory`
- **Arguments:**
  - `path` (`string`): Root directory
  - `recursive` (`boolean`, optional): Delete in subdirectories (default: `false`)
- **Returns:** `Object` - `{ status, result, message }`

### 42. `deleteAllEmptyDirsInDirectory`

Asynchronously deletes all empty directories in a directory.

- **Tool Name:** `delete-all-empty-dirs-in-directory`
- **Arguments:**
  - `path` (`string`): Root directory
  - `recursive` (`boolean`, optional): Delete in subdirectories (default: `false`)
- **Returns:** `Object` - `{ status, result, message }`

### 43. `mimeTypes`

Constant object mapping file extensions to MIME types.

- **Tool Name:** `mime-types`
- **Arguments:** None
- **Returns:** `Object` - Map of extensions to MIME types

### 44. `appendFile`

Asynchronously appends data to a file (creates it when missing; JSONL-friendly).

- **Tool Name:** `append-file`
- **Arguments:**
  - `path` (`string`): File path
  - `content` (`string`): Data to append
  - `encoding` (`string`, optional): File encoding (default: `'utf8'`)
- **Returns:** `Object` - `{ result, status, message }`

### 45. `appendFileSync`

Synchronous variant of `appendFile` (`isSync` — not registered over MCP where the async counterpart serves it).

### 46. `searchInFiles`

Regex search over a permission-gated tree (`r` permission). Binary/oversized files skipped; caps reported via `truncated`.

- **Tool Name:** `search-in-files`
- **Arguments:**
  - `path` (`string`): Root directory to search
  - `pattern` (`string`): JavaScript regex matched per line
  - `filePattern` (`string`, optional): Glob over file base names (subset: `* ? **`)
  - `caseSensitive` (`boolean`, optional): default `false`
  - `contextLines` (`number`, optional): context around each match (default `0`)
  - `maxMatches` (`number`, optional): total cap (default `200`)
  - `maxPerFile` (`number`, optional): per-file cap (default `50`)
  - `excludedDirs` (`string[]`, optional): directory names to skip anywhere
  - `maxFileSizeBytes` (`number`, optional): size skip threshold (default `2000000`)
  - `cursor` (`string`, optional): continuation cursor — `"start"` for page 0 or a previous `nextCursor`; omit for the legacy capped output. Progress-token calls also stream `notifications/progress`
- **Returns:** `Object` - `{ matches: [{ file, line, text, context? }], truncated, filesScanned, nextCursor?, error? }`

### 47. `findFilesByPattern`

Glob discovery over a permission-gated tree (documented subset: `*`, `?`, `**`; deterministic hand-rolled matcher).

- **Tool Name:** `find-files-by-pattern`
- **Arguments:**
  - `root` (`string`): Root directory
  - `pattern` (`string`): Glob (base-name at any depth without `/`, relative-path match with `/`)
  - `excludedDirs` (`string[]`, optional): directory names to skip
  - `maxResults` (`number`, optional): cap (default `1000`)
  - `cursor` (`string`, optional): continuation cursor (same flow as `search-in-files`; paginated pages come back in walk order)
- **Returns:** `Object` - `{ matches: string[], truncated, nextCursor?, error? }`

### 48. `tree`

Permission-gated (`r`) directory tree: nested, dirs-first sorted, paths relative to the root with forward slashes. `depth` caps recursion (capped dirs flagged `truncated`), `maxEntries` caps the walk fail-safe (default 1000), symlinks are skipped (no link-escape), per-directory read errors surface as an `error` field instead of a throw. Detail in [`file-system-utils.md`](file-system-utils.md).

- **Tool Name:** `tree`
- **Arguments:**
  - `root` (`string`): Directory to enumerate — needs read permission
  - `depth` (`number`, optional): Max levels (default unlimited)
  - `includeFiles` (`boolean`, optional): default `true`
  - `includeSizes` (`boolean`, optional): add byte sizes to file entries (default `false`)
  - `excludedDirs` (`string[]`, optional): directory names to skip
  - `maxEntries` (`number`, optional): total entry cap (default `1000`)
- **Returns:** `Object` - `{ root, entries, entryCount, truncated, error? }`

---

## General Utils

### 1. `generateUuid`

Generates a unique string identifier (UUID-formatted).

- **Tool Name:** `generate-uuid`
- **Arguments:**
  - `radix` (`number`, optional): Radix for characters — integer **2–36**, `pseudo` mode only (ignored for `rfc4122`; default: `16`). Out-of-range/non-integer values in `pseudo` mode fail with a clear `RangeError` (surfaced as an `isError` tool result)
  - `algorithm` (`"pseudo" | "rfc4122"`, optional): `rfc4122` (default since 4.0.0, crypto-random UUIDv4) or `pseudo` (legacy time-seeded, collision-prone)
- **Returns:** `string` - Unique identifier

### 2. `slowDown`

Pauses execution for a specified time.

- **Tool Name:** `slow-down`
- **Arguments:**
  - `timeDelay` (`number`, optional): Delay in milliseconds (default: `7747`)
- **Returns:** `null` - Resolves after delay

### 3. `enumerate`

Formats an array into a grammatically correct list.

- **Tool Name:** `enumerate`
- **Arguments:**
  - `items` (`Array<string>`): Strings to enumerate
  - `useAnd` (`boolean`, optional): Use 'and' as connector (default: `false`)
- **Returns:** `string` - Formatted list (e.g., `'a, b, or c'`)

### 4. `getRandomNumber`

Generates a random integer within a range.

- **Tool Name:** `get-random-number`
- **Arguments:**
  - `min` (`number`, optional): Lower bound inclusive (default: `0`)
  - `max` (`number`, optional): Upper bound exclusive (default: `10`)
- **Returns:** `number` - Random integer

### 5. `getNumericValue`

Extracts the first numeric value from a string.

- **Tool Name:** `get-numeric-value`
- **Arguments:**
  - `str` (`string`): Input string
- **Returns:** `number` - Extracted number, or NaN

### 6. `getValidatedStringValue`

Converts a value to string, returns null if input is null/undefined.

- **Tool Name:** `get-validated-string-value`
- **Arguments:**
  - `input` (`any`): Value to convert
- **Returns:** `string` | `null` - String representation

### 7. `replaceWithForwardSlash`

Replaces all backslashes with forward slashes.

- **Tool Name:** `replace-with-forward-slash`
- **Arguments:**
  - `str` (`string`): Input string
- **Returns:** `string` - String with forward slashes

### 8. `debounce`

Replaces a registered callback with its debounced version (the callback must first be registered via `register-callback`).

- **Tool Name:** `debounce`
- **Arguments:**
  - `fnId` (`string`): ID of the registered callback to debounce
  - `delay` (`number`, optional): Delay in ms (default: `2500`)
- **Returns:** `Object` - `{ status: "debounced" | "failed", fnId, delay }`

### 9. `waitForCondition`

Polls a registered condition callback (at 10ms intervals) until it returns true, then optionally runs a success callback. Bounded by `timeout`.

- **Tool Name:** `wait-for-condition`
- **Arguments:**
  - `conditionId` (`string`): ID of the registered condition callback (must return boolean; sync or async)
  - `onTrueId` (`string`, optional): ID of the registered success callback
  - `messageId` (`string`, optional): ID of the registered progress callback (runs every 10 loops)
  - `timeout` (`number`, optional): Max wait time in ms (default: `30000`)
- **Returns:** `Object` - `{ status: "success" | "timed out" }`

### 10. `moderator`

Processes an array in chunks using a registered callback to avoid blocking the event loop.

- **Tool Name:** `moderator`
- **Arguments:**
  - `arr` (`Array`): Array to process
  - `callbackId` (`string`): ID of the registered async callback, signature `(chunk, firstIndex, lastIndex, globalIndex)`
  - `bulkCount` (`number`, optional): Chunk size (default: `5`)
- **Returns:** `Object` - `{ status: string }` processing completion status

---

## Node Utils

### 1. `spawnOnChildProcess`

Spawns a Node.js child process by forking a JavaScript file.

- **Tool Name:** `spawn-on-child-process`
- **Arguments:**
  - `filePath` (`string`): Path to Node.js script to fork
- **Returns:** `string` - Confirmation message

### 2. `runSystemCommand`

Executes a system binary with restricted working directory and security checks.

- **Tool Name:** `run-system-command`
- **Arguments:**
  - `command` (`string`): Shell command (e.g., `'echo hello'`)
  - `cwd` (`string`): Target working directory
- **Returns:** `Object` - `{ statusOk, message, stdout, stderr, command }`

### 3. `getAppDataDirPath`

Returns the platform-specific application data directory path.

- **Tool Name:** `get-app-data-dir-path`
- **Arguments:** None
- **Returns:** `string` - Application data directory path

---

## JSON Utils

### 1. `parseValidatedJSON`

Attempts to parse a string as JSON, returns original input if parsing fails.

- **Tool Name:** `parse-validated-json`
- **Arguments:**
  - `input` (`string`): String to parse
- **Returns:** `any` - Parsed JSON or original input

### 2. `createJsonFileObject` — **no longer an MCP tool**

Removed from the tool catalog on 2026-12-16: over MCP it returned
method-bearing objects (`getSavedData`/`addData`/`clearData`) that don't
serialize — effectively non-callable remotely. The library-level factory
remains available to in-process hosts (see
[`docs/json-utils.md`](json-utils.md)).

---

## Objects/Array Utils

### 1. `getValidatedPropValues`

Gets property values from a nested object by traversing property names.

- **Tool Name:** `get-validated-prop-values`
- **Arguments:**
  - `objStr` (`string`): JSON string of object
  - `propNames` (`Array<string>`): Property path (e.g., `['user', 'profile', 'name']`)
- **Returns:** `any` - Property values at the path

### 2. `isObjectInArray`

Checks if an object exists in an array.

- **Tool Name:** `is-object-in-array`
- **Arguments:**
  - `objStr` (`string`): JSON string of object to find
  - `arrStr` (`string`): JSON string of array
  - `keysToCheck` (`Array<string>`, optional): Specific keys to compare
- **Returns:** `boolean` - True if object exists in array

### 3. `getAllObjectKeys`

Gets all unique keys from an array of objects.

- **Tool Name:** `get-all-object-keys`
- **Arguments:**
  - `arrStr` (`string`): JSON string of array of objects
- **Returns:** `Array<string>` - Array of unique key names

### 4. `sortObjectsByDate`

Sorts an array of objects by a date property.

- **Tool Name:** `sort-objects-by-date`
- **Arguments:**
  - `arrStr` (`string`): JSON string of array
  - `dateProp` (`string`, optional): Date property name (default: `'dateCreated'`)
  - `ascending` (`boolean`, optional): Sort ascending (default: `true`)
- **Returns:** `Array` - Sorted array

### 5. `sortObjectsByPropName`

Sorts an array of objects by a specific property.

- **Tool Name:** `sort-objects-by-prop-name`
- **Arguments:**
  - `arrStr` (`string`): JSON string of array
  - `propName` (`string`): Property name to sort by
  - `ascending` (`boolean`, optional): Sort ascending (default: `true`)
- **Returns:** `Array` - Sorted array

### 6. `objectToString`

Converts an object to a readable string format.

- **Tool Name:** `object-to-string`
- **Arguments:**
  - `objStr` (`string`): JSON string of object
  - `delimiter` (`string`, optional): Separator (default: `', '`)
- **Returns:** `string` - Readable string representation

### 7. `isObjectUnique`

Checks if an object is unique in an array.

- **Tool Name:** `is-object-unique`
- **Arguments:**
  - `objStr` (`string`): JSON string of object to check
  - `arrStr` (`string`): JSON string of array
  - `keys` (`Array<string>`, optional): Specific keys to compare
- **Returns:** `boolean` - True if object is unique

### 8. `filterUnlistedObjects`

Filters out objects already in a local list.

- **Tool Name:** `filter-unlisted-objects`
- **Arguments:**
  - `localObjectsStr` (`string`): JSON string of local objects
  - `allObjectsStr` (`string`): JSON string of all objects
  - `keys` (`Array<string>`, optional): Specific keys to compare
- **Returns:** `Array` - Filtered array

### 9. `shuffleArr`

Shuffles an array using Fisher-Yates algorithm.

- **Tool Name:** `shuffle-arr`
- **Arguments:**
  - `arrStr` (`string`): JSON string of array
- **Returns:** `Array` - Shuffled array

### 10. `objectCompare`

Compares two objects for equality.

- **Tool Name:** `object-compare`
- **Arguments:**
  - `targetStr` (`string`): JSON string of target object
  - `sourceStr` (`string`): JSON string of source object
- **Returns:** `boolean` - True if objects are equal

### 11. `assignProps`

Recursively assigns properties from source to target object.

- **Tool Name:** `assign-props`
- **Arguments:**
  - `targetStr` (`string`): JSON string of target object
  - `sourceStr` (`string`): JSON string of source object
- **Returns:** `any` - Target object with assigned properties

### 12. `deepMerge`

Deep merges multiple objects together.

- **Tool Name:** `deep-merge`
- **Arguments:**
  - `targetStr` (`string`): JSON string of base object
  - `sourceStr` (`string`): JSON string of source object
- **Returns:** `any` - Deep merged object

---

## String Utils

### 1. `toUrl`

Converts a string to a URL-friendly slug.

- **Tool Name:** `to-url`
- **Arguments:**
  - `str` (`string`): Input string
- **Returns:** `string` - URL slug (e.g., `'hello-world'`)

### 2. `toCapitalize`

Capitalizes the first letter of a string.

- **Tool Name:** `to-capitalize`
- **Arguments:**
  - `str` (`string`): Input string
- **Returns:** `string` - Capitalized string

### 3. `toCapitalizeAll`

Capitalizes the first letter of each word.

- **Tool Name:** `to-capitalize-all`
- **Arguments:**
  - `str` (`string`): Input string
- **Returns:** `string` - String with all words capitalized

### 4. `toNormalString`

Converts camelCase, snake_case, or kebab-case to normal string.

- **Tool Name:** `to-normal-string`
- **Arguments:**
  - `str` (`string`): Input string
  - `previousFormat` (`'camel-case'` | `'underscored'` | `'kebab-case'`, optional): Previous format
- **Returns:** `string` - Normal string (first letter capitalized, rest lowercased, e.g., `'Hello world'`)

### 5. `getInitials`

Gets initials from a full name.

- **Tool Name:** `get-initials`
- **Arguments:**
  - `str` (`string`): Name string (e.g., `'John Doe'`)
- **Returns:** `string` - Initials (e.g., `'JD'`)

### 6. `toCamelCase`

Converts a string to camelCase.

- **Tool Name:** `to-camel-case`
- **Arguments:**
  - `str` (`string`): Input string
  - `url` (`boolean`, optional): Use hyphens as separators
  - `initialCap` (`boolean`, optional): Capitalize first letter
- **Returns:** `string` - camelCase string

### 7. `parseCsv`

RFC-4180 CSV parser (quoted delimiters/newlines, doubled-quote escapes, CRLF).

- **Tool Name:** `parse-csv`
- **Arguments:**
  - `data` (`string`): CSV text
  - `delimiter` (`string`, optional): default `,`
  - `quote` (`string`, optional): default `"`
  - `escape` (`string`, optional): default `"` (RFC doubling)
  - `maxRows` (`number`, optional): cap, 0 = unlimited
- **Returns:** `Object` - `{ rows: string[][], truncated }`

### 8. `base64Encode`

Encodes a string to base64.

- **Tool Name:** `base64-encode`
- **Arguments:**
  - `str` (`string`): Text to encode
  - `encoding` (`string`, optional): input text encoding (default `utf8`)
- **Returns:** `string` - base64

### 9. `base64Decode`

Decodes base64 with strict validation (illegal characters, mid-string padding, impossible lengths rejected).

- **Tool Name:** `base64-decode`
- **Arguments:**
  - `str` (`string`): base64 input
- **Returns:** `string` - Decoded UTF-8 text

### 10. `stripHtml`

Best-effort plain-text extraction from HTML markup: drops comments and script/style/noscript/template/svg/math content, keeps `<title>`, turns block tags into line breaks, opens `<li>` bullets, space-separates table cells, decodes numeric + ~50 common named entities (unknown entities stay verbatim), and normalizes whitespace. Regex-based — explicitly NOT an HTML parser (a real parser was rejected; this closes the raw-HTML gap `fetch-url` opened without a dependency). Never throws. Detail in [`string-utils.md`](string-utils.md).

- **Tool Name:** `strip-html`
- **Arguments:**
  - `html` (`string`): HTML source (UTF-8)
- **Returns:** `string` - Extracted plain text (whitespace normalized)

### 11. `base64UrlEncode`

RFC 4648 §5 base64url encode — URL-safe alphabet (`-`/`_`), **no padding** (the JWT convention).

- **Tool Name:** `base64-url-encode`
- **Arguments:**
  - `str` (`string`): Text to encode
  - `encoding` (`string`, optional): input text encoding (default `utf8`)
- **Returns:** `string` - base64url text (unpadded)

### 12. `base64UrlDecode`

Strict base64url decode to UTF-8: standard-base64 characters (`+`/`/`) and impossible lengths are rejected; trailing padding is accepted optionally. Invalid input throws (surfaced as an `isError` result) — never returns garbage.

- **Tool Name:** `base64-url-decode`
- **Arguments:**
  - `str` (`string`): base64url input
- **Returns:** `string` - Decoded UTF-8 text

### 13. `hexEncode`

UTF-8 text → lowercase hex (base16).

- **Tool Name:** `hex-encode`
- **Arguments:**
  - `str` (`string`): Text to encode
- **Returns:** `string` - Lowercase hex

### 14. `hexDecode`

Strict hex decode (even length, hex digits only) → UTF-8 text. Invalid input throws (`isError`).

- **Tool Name:** `hex-decode`
- **Arguments:**
  - `str` (`string`): Hex input
- **Returns:** `string` - Decoded UTF-8 text

### 15. `base32Encode`

RFC 4648 §6 base32 encode (`A-Z` `2-7`). Padding on by default; `{ padding: false }` for the unpadded variant.

- **Tool Name:** `base32-encode`
- **Arguments:**
  - `str` (`string`): Text to encode
  - `padding` (`boolean`, optional): pad with `=` to a multiple of 8 (default `true`)
- **Returns:** `string` - base32 text

### 16. `base32Decode`

Strict base32 decode (case-insensitive, padding optional): rejects non-alphabet characters and impossible group sizes (1/3/6). Invalid input throws (`isError`).

- **Tool Name:** `base32-decode`
- **Arguments:**
  - `str` (`string`): base32 input
- **Returns:** `string` - Decoded UTF-8 text

### 17. `extractRegexAll`

Every regex match with position, numbered captures and named groups (match data as structured JSON — a model cannot reliably enumerate `g` matches unaided). Global flag forced; invalid pattern returns `{ matches: [], count: 0, error }` instead of throwing.

- **Tool Name:** `extract-regex-all`
- **Arguments:**
  - `str` (`string`): Text to scan
  - `pattern` (`string`): Regex source (JS syntax)
  - `flags` (`string`, optional): regex flags (default `"g"`, e.g. `"gi"`)
- **Returns:** `Object` - `{ matches: [{ match, index, captures?, groups? }], count, error? }`

---

## Hash Utils

### 1. `hashString`

Cryptographic hash of a UTF-8 string; algorithm allowlist: `sha256` (default), `sha512`, `sha1`, `md5`.

- **Tool Name:** `hash-string`
- **Arguments:**
  - `data` (`string`): Text to hash
  - `algorithm` (`string`, optional): allowlisted algorithm
  - `outputEncoding` (`string`, optional): `hex` (default) or `base64`
- **Returns:** `string` - Hex or base64 digest

### 2. `hashFile`

Cryptographic hash of a file, streamed (requires `r` permission).

- **Tool Name:** `hash-file`
- **Arguments:**
  - `path` (`string`): File to hash
  - `algorithm` (`string`, optional): allowlisted algorithm
  - `outputEncoding` (`string`, optional): `hex` (default) or `base64`
- **Returns:** `string` - Hex or base64 digest

---

## Network Utils

### 1. `fetchUrl`

Fail-closed HTTP GET/HEAD gated by `networkAllowedHosts` (exact / `*.wildcard` / `host:port` / IP-literal entries), http(s) scheme only, private/loopback/link-local resolved addresses rejected (SSRF), redirects re-validated per hop, streamed body capped at `maxBytes`; text bodies only. NOT part of the default `primary` toolset — opt in deliberately, and see [`network-utils.md`](network-utils.md) for the DNS-rebinding caveat.

- **Tool Name:** `fetch-url`
- **Arguments:**
  - `url` (`string`): Absolute http(s) URL
  - `method` (`"GET" | "HEAD"`, optional)
  - `headers` (`Object`, optional): request headers
  - `timeoutMs` (`number`, optional): default `15000`
  - `maxBytes` (`number`, optional): default `5000000`
  - `maxRedirects` (`number`, optional): default `5`
  - `extractText` (`boolean`, optional): default `false` — for `text/html` / `application/xhtml+xml` responses, replace the body with `strip-html`'s extracted plain text (`extracted: true`); other content-types are returned as-is with `extracted: false` and a note.
- **Returns:** `Object` - `{ ok, status, statusText, headers, contentType, body, binary, bytes, truncated, finalUrl, message?, extracted? }`

---

## Git Utils

### 1. `gitReadOnly`

Allowlisted read-only git (`status`, `log`, `diff`, `show`, `blame`, `ls-files`, `rev-parse`, `describe`): shell-free spawn in an `r`-granted cwd, pagers/ext-transport disabled, config-injection arguments (`-c`, `--git-dir`, `--output`, ...) blocked, ambient `GIT_*` env stripped. `git` stays banned in `run-system-command`. See [`git-utils.md`](git-utils.md).

- **Tool Name:** `git-read-only`
- **Arguments:**
  - `cwd` (`string`): Repository path — requires `r` permission
  - `subcommand` (`string`): one of the allowlist (z.enum — invalid values rejected at the schema)
  - `args` (`string[]`, optional): post-subcommand arguments
  - `timeoutMs` (`number`, optional): default `30000`
- **Returns:** `Object` - `{ statusOk, exitCode, message, stdout, stderr, truncated }`

---

## URL Utils

### 1. `urlConstructor`

Reconstructs a URL from its parts.

- **Tool Name:** `url-constructor`
- **Arguments:**
  - `urlString` (`string`): URL to process
- **Returns:** `string` - Reconstructed URL

### 2. `objectToQueryString`

Converts a JavaScript object to a query string.

- **Tool Name:** `object-to-query-string`
- **Arguments:**
  - `obj` (`string`): JSON string of object
- **Returns:** `string` - Query string (e.g., `'a=1&b=2'`)

### 3. `queryStringToObject`

Converts a query string to a JavaScript object.

- **Tool Name:** `query-string-to-object`
- **Arguments:**
  - `queryString` (`string`): Query string (with or without leading `?`)
- **Returns:** `Object` - Parsed JavaScript object

### 4. `urlToQueryStringObject`

Parses a URL and extracts query parameters as an object.

- **Tool Name:** `url-to-query-string-object`
- **Arguments:**
  - `urlString` (`string`): Full URL
  - `trailingSlash` (`boolean`, optional): Add trailing slash
- **Returns:** `Object` | `null` - `{ queryObject, originalUrl, origin, pathName, queryString, urlWithoutQueryString }`, or `null` if the URL is invalid

### 5. `objectToDotNotation`

Converts a nested object to dot notation.

- **Tool Name:** `object-to-dot-notation`
- **Arguments:**
  - `obj` (`string`): JSON string of object
- **Returns:** `Object` - Object with dot notation keys (e.g., `{ 'a.b': 1 }`)

### 6. `dotNotationToObject`

Converts dot notation back to a nested object.

- **Tool Name:** `dot-notation-to-object`
- **Arguments:**
  - `dotNotationStr` (`string`): JSON string of dot notation object
- **Returns:** `Object` - Nested JavaScript object

### 7. `getDomain`

Extracts the domain from a URL.

- **Tool Name:** `get-domain`
- **Arguments:**
  - `url` (`string`): URL
- **Returns:** `string` - Domain (e.g., `'example.com'`)

### 8. `checkSubDomain`

Checks if a URL contains the domain of another URL.

- **Tool Name:** `check-sub-domain`
- **Arguments:**
  - `mainUrl` (`string`): Main domain URL
  - `subUrl` (`string`): URL to check
- **Returns:** `boolean` - True if subUrl is a subdomain of mainUrl

---

## Stats Utils

Zero-dep descriptive statistics — the arithmetic a model cannot do reliably. Non-numeric entries (`null`/`undefined`/`""`/booleans/strings that don't parse as finite numbers) are filtered out; empty input returns `null`s / zero counts and never throws. Detail in [`stats-utils.md`](stats-utils.md).

### 1. `statistics`

`count`/`min`/`max`/`mean`/`median`/`mode`/`variance`/`stdDev` in one pass. Population variance by default; `{ sample: true }` uses the n-1 divisor.

- **Tool Name:** `statistics`
- **Arguments:**
  - `values` (`Array`): numeric values (non-finite entries filtered)
  - `sample` (`boolean`, optional): sample (n-1) variance/stdDev (default `false`)
- **Returns:** `Object` - `{ count, min, max, mean, median, mode: number[], variance, stdDev, sample }` (nulls on empty)

### 2. `percentile`

Percentile via linear interpolation between closest ranks (R-7 / NumPy default method).

- **Tool Name:** `percentile`
- **Arguments:**
  - `values` (`Array`): numeric values
  - `p` (`number`): percentile, 0–100
- **Returns:** `number | null` - interpolated value (`null` on empty input)

### 3. `linearRegression`

Ordinary least-squares fit. `null` slope/intercept/r2 when the fit is undefined (fewer than 2 points or all x equal).

- **Tool Name:** `linear-regression`
- **Arguments:**
  - `data` (`Array`): `[x,y]` pairs, `{x,y}` objects, or plain y-values (x = index)
- **Returns:** `Object` - `{ n, slope, intercept, r2 }`

### 4. `movingAverage`

Trailing (default) or centered moving average. Output length equals input; windows reaching past the edges or containing a non-numeric entry are `null`.

- **Tool Name:** `moving-average`
- **Arguments:**
  - `values` (`Array`): numeric series
  - `window` (`number`, optional): window size (default `3`)
  - `align` (`"trailing" | "centered"`, optional): default `"trailing"`
- **Returns:** `Array<(number|null)>` - aligned to the input length

### 5. `shannonEntropy`

Shannon entropy in bits per symbol over Unicode code points — a deterministic "is this random / a secret / compressed?" signal. `"aaaa"` → `0`, `"ab"` → `1`.

- **Tool Name:** `shannon-entropy`
- **Arguments:**
  - `str` (`string`): input string
- **Returns:** `number` - bits per symbol (0 for empty or single-symbol input)

### 6. `histogramBins`

Equal-width histogram. `binCount` defaults to `ceil(sqrt(n))`; all-equal values fall into one unit-wide bin; the max value lands in the last (inclusive) bin.

- **Tool Name:** `histogram-bins`
- **Arguments:**
  - `values` (`Array`): numeric values
  - `binCount` (`number`, optional): default `ceil(sqrt(n))`
- **Returns:** `Object` - `{ bins: [{ lower, upper, count }], edges, width, count }`

### 7. `bucketTimeSeries`

Group items into fixed-size epoch-ms buckets by a time field (epoch number, `Date`, or parseable string), summing a value field (each item counts 1 when `value` is omitted). Ascending buckets plus a skipped count.

- **Tool Name:** `bucket-time-series`
- **Arguments:**
  - `items` (`Array`): items to bucket
  - `time` (`string`, optional): field resolving to a Date/epoch/string (default `"timestamp"`)
  - `value` (`string`, optional): field to sum; omit to count each item as 1
  - `bucketMs` (`number`, optional): bucket width in ms (default `86400000` = 1 day)
- **Returns:** `Object` - `{ buckets: [{ bucketStart, bucketEnd, count, sum }], bucketMs, skipped }`

---

## Data Utils

Zero-dep bulk shaping (the missing middle of Objects/Array Utils). Key selectors are **field names** over the MCP wire (the library also accepts functions directly); non-array input yields empty results; every function is pure. Detail in [`data-utils.md`](data-utils.md).

### 1. `groupBy`

Group objects by a field into `{ [keyValue]: [items…] }`, insertion order preserved.

- **Tool Name:** `group-by`
- **Arguments:**
  - `items` (`Array`): array to group
  - `key` (`string`): field name to group by
- **Returns:** `Object` - `{ [keyValue]: items[] }`

### 2. `countBy`

Count array items per value of a field.

- **Tool Name:** `count-by`
- **Arguments:**
  - `items` (`Array`): array
  - `key` (`string`): field name
- **Returns:** `Object` - `{ [keyValue]: count }`

### 3. `aggregate`

Group by a field and reduce metrics — one row per group in first-seen order.

- **Tool Name:** `aggregate`
- **Arguments:**
  - `items` (`Array`): records
  - `by` (`string`): field to group by
  - `metrics` (`Array<{ name, field?, op? }>`): ops `sum` | `avg` | `min` | `max` | `count` — `count` counts the group; the numeric ops reduce the numeric entries of `field` (non-numeric dropped)
- **Returns:** `Array<Object>` - one row per group (`{ <by-field>, ...metrics }`)

### 4. `join`

Relational join of two object arrays on a key field (or `[leftKey, rightKey]`); merged rows are `{ ...left, ...right }`.

- **Tool Name:** `join`
- **Arguments:**
  - `left` (`Array`), `right` (`Array`): records
  - `on` (`string | [string, string]`): key field, or `[leftKey, rightKey]`
  - `type` (`"inner" | "left"`, optional): default `"inner"`
- **Returns:** `Array<Object>` - merged rows

### 5. `uniqueBy`

Dedupe objects by a field, keeping the first occurrence, order preserved.

- **Tool Name:** `unique-by`
- **Arguments:**
  - `items` (`Array`): array
  - `key` (`string`): field name
- **Returns:** `Array` - deduped items

### 6. `partition`

Split an array into `[truthy, falsy]` by a field's truthiness.

- **Tool Name:** `partition`
- **Arguments:**
  - `items` (`Array`): array
  - `predicate` (`string`): field name tested for truthiness
- **Returns:** `[Array, Array]` - `[matched, rest]`

### 7. `chunk`

Split into consecutive arrays of at most `size` elements (size clamped to ≥ 1).

- **Tool Name:** `chunk`
- **Arguments:**
  - `items` (`Array`): array
  - `size` (`number`): max chunk size
- **Returns:** `Array<Array>` - chunks

### 8. `flatten`

Flatten a nested array up to `depth`.

- **Tool Name:** `flatten`
- **Arguments:**
  - `items` (`Array`): nested array
  - `depth` (`number`, optional): depth to flatten (default `Infinity`)
- **Returns:** `Array` - flattened items

### 9. `pick`

New object containing only the listed keys that are present.

- **Tool Name:** `pick`
- **Arguments:**
  - `object` (`Object`): source object
  - `keys` (`string[]`): keys to keep
- **Returns:** `Object` - picked subset

### 10. `omit`

Shallow copy without the listed keys.

- **Tool Name:** `omit`
- **Arguments:**
  - `object` (`Object`): source object
  - `keys` (`string[]`): keys to remove
- **Returns:** `Object` - remaining keys

### 11. `renameKeys`

Shallow copy with keys renamed via a mapping.

- **Tool Name:** `rename-keys`
- **Arguments:**
  - `object` (`Object`): source object
  - `mapping` (`Object`): `{ oldKey: newKey }`
- **Returns:** `Object` - renamed copy

### 12. `compact`

Recursively drop `null`/`undefined` (and with `dropEmpty`, `""`/`[]`/`{}`) — also a context-saver. Pure copy.

- **Tool Name:** `compact`
- **Arguments:**
  - `value` (`any`): value to prune
  - `dropEmpty` (`boolean`, optional): also drop empty string/array/object (default `false`)
- **Returns:** `any` - pruned copy

---

## Semver Utils

Zero-dependency semver: strict parsing, canonical §11 precedence, node-semver
range matching. All return `{ statusOk, … }` envelopes and **never throw**;
malformed input (including malformed **ranges**) yields `statusOk:false`
(fail-closed, never a silent `satisfied:false`). Shared contracts — optional
single `v`/`=` prefix; no leading zeros in numeric identifiers; build metadata
ignored for precedence; prereleases only satisfy a range when a comparator
carries a prerelease on the same `major.minor.patch` tuple.

### 1. `parseVersion`

Strict parse into components + normalized version (build stripped).

- **Tool Name:** `parse-version`
- **Arguments:**
  - `version` (`string` | `number`): e.g. `"1.2.3-beta.1+build.5"`, `"v1.2.3"`
- **Returns:** `{ statusOk, version, raw, major, minor, patch, prerelease: string[], build: string[] }`

### 2. `compareVersions`

Canonical precedence → `-1 | 0 | 1`. `1.0.0-alpha < 1.0.0-alpha.1 <
1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0`; build ignored.

- **Tool Name:** `compare-versions`
- **Arguments:**
  - `a` (`string` | `number`), `b` (`string` | `number`): versions to compare
- **Returns:** `{ statusOk, result: -1|0|1 }`

### 3. `satisfiesRange`

node-semver ranges: `^ ~ > >= < <= =`, x-ranges (`1.2.x`, `1.x`, `*`), AND-by-space, `||` unions, hyphen ranges `A - B`. `1.2.3-beta ∈ ">=1.2.3-alpha <1.3.0"` but `∉ "^1.2.3"`; `1.0.0-beta ∉ "*"`.

- **Tool Name:** `satisfies-range`
- **Arguments:**
  - `version` (`string` | `number`): version to test
  - `range` (`string`): e.g. `"^1.2.3 || ~2.0.0"`
- **Returns:** `{ statusOk, satisfied }`

### 4. `coerceVersion`

First version-shaped substring, zero-padded (`"v2"`→`2.0.0`, `"version 1.2"`→`1.2.0`, `"2.2.3-rc.2"`→`2.2.3-rc.2`).

- **Tool Name:** `coerce-version`
- **Arguments:**
  - `input` (`string` | `number`): arbitrary text
- **Returns:** `{ statusOk, version, raw }`

### 5. `incrementVersion`

node-semver `inc`: `major|minor|patch|premajor|preminor|prepatch|prerelease` + optional `identifier`. `1.2.3-beta →major→ 1.0.0` (pre drops, no bump); `1.2.3 →prerelease(beta)→ 1.2.4-beta.0`; `1.2.3-beta.1 →prerelease(beta)→ 1.2.3-beta.2`; `"alpha"` restarts the counter.

- **Tool Name:** `increment-version`
- **Arguments:**
  - `version` (`string` | `number`), `release` (enum), `identifier` (`string`, optional, `[0-9A-Za-z-]+`)
- **Returns:** `{ statusOk, version }`

---

## Number Utils

Intl-backed number formatting/parsing. Both **never throw** — failures return `{ statusOk:false, message }` envelopes. Detail in [`number-utils.md`](number-utils.md).

### 1. `formatNumber`

Locale-aware formatting via `Intl.NumberFormat`: styles, notation, sign/grouping/fraction-digit control.

- **Tool Name:** `format-number`
- **Arguments:**
  - `value` (`string | number`): finite number or numeric string
  - `locale` (`string`, optional): BCP-47 locale (default `en-US`)
  - `style` (`"decimal" | "percent" | "currency" | "unit"`, optional)
  - `currency` (`string`, optional): ISO 4217 code, for `style: "currency"`
  - `unit` (`string`, optional): e.g. `"kilometer"`, for `style: "unit"`
  - `notation` (`"standard" | "scientific" | "engineering" | "compact"`, optional)
  - `signDisplay` (`"auto" | "never" | "always" | "exceptZero"`, optional)
  - `useGrouping` (`boolean`, optional)
  - `minimumFractionDigits` / `maximumFractionDigits` (`number`, optional)
- **Returns:** `{ statusOk, formatted, number, locale }` or `{ statusOk:false, message }`

### 2. `parseNumber`

Inverse of `formatNumber`'s decimal style: strips the locale group separator, maps the decimal separator, accepts sign/scientific/U+2212. Percent/currency text and non-ASCII digits are **rejected, never misread**; a literal `.` is accepted as the decimal separator in any locale (documented leniency).

- **Tool Name:** `parse-number`
- **Arguments:**
  - `value` (`string | number`): formatted number string
  - `locale` (`string`, optional): BCP-47 locale (default `en-US`)
- **Returns:** `{ statusOk, number, locale }` or `{ statusOk:false, message }`

---

## Table Utils

`parse-csv`'s inverse writers — pure string builders; non-array input returns `""`. Detail in [`table-utils.md`](table-utils.md).

### 1. `toCsv`

RFC-4180 CSV (quote only when needed, internal quotes doubled; `parseCsv(toCsv(rows, opts), opts)` round-trips, custom delimiter/escape included). Object columns follow first-seen key order unless `columns` is given.

- **Tool Name:** `to-csv`
- **Arguments:**
  - `rows` (`Array`): objects (or arrays) to serialize
  - `columns` (`string[]`, optional): column order for object rows
  - `delimiter` (`string`, optional): default `,`
  - `quote` (`string`, optional): default `"`
  - `escape` (`string`, optional): default `"` (doubling); other chars use escape+quote sequences
  - `header` (`boolean`, optional): emit header row for object rows (default `true`)
  - `lineEnding` (`string`, optional): default `\n` (`\r\n` for strict spreadsheets)
- **Returns:** `string` - CSV text

### 2. `toMarkdownTable`

GitHub-flavored-Markdown pipe table (pipes escaped, cell newlines → `<br>`).

- **Tool Name:** `to-markdown-table`
- **Arguments:**
  - `rows` (`Array`): objects (or arrays)
  - `columns` (`string[]`, optional)
  - `header` (`boolean`, optional)
- **Returns:** `string` - Markdown table

### 3. `formatTable`

Plain-text aligned monospace table (dashed header rule; `maxWidth` clips cells with an ellipsis that counts toward the clip).

- **Tool Name:** `format-table`
- **Arguments:**
  - `rows` (`Array`): objects (or arrays)
  - `columns` (`string[]`, optional)
  - `header` (`boolean`, optional)
  - `padding` (`number`, optional): spaces between columns (default `1`)
  - `maxWidth` (`number`, optional): clip cells (0/off = unlimited)
- **Returns:** `string` - aligned plain-text table

---

## Color Utils

Zero-dep color math; both tools **never throw** (`statusOk:false` envelopes on garbage). Detail in [`color-utils.md`](color-utils.md).

### 1. `colorConvert`

Parse hex (`#RGB`/`#RGBA`/`#RRGGBB`/`#RRGGBBAA`), `rgb()`/`rgba()`, `hsl()`/`hsla()` (comma or space syntax, `%` channels) → `rgb`, `hsl`, `hex` (alpha appended only when `a < 1`) and canonical CSS strings. Out-of-range channels clamp; named colors are **not** parsed.

- **Tool Name:** `color-convert`
- **Arguments:**
  - `color` (`string`): CSS color string
- **Returns:** `{ statusOk, rgb: {r,g,b,a}, hsl: {h,s,l}, hex, css: { hex, rgb, hsl } }` or `{ statusOk:false, message }`

### 2. `contrastRatio`

WCAG 2.x contrast ratio `(L1+0.05)/(L2+0.05)` between two colors, plus both relative luminances and the AA/AAA normal/large pass flags (4.5 / 3.0 / 7.0 / 4.5). Boundary fixtures: `#767676` on white = 4.54 (AA passes), `#777777` = 4.48 (fails).

- **Tool Name:** `contrast-ratio`
- **Arguments:**
  - `foreground` (`string`), `background` (`string`): any parseable color strings
- **Returns:** `{ statusOk, ratio, luminance: { foreground, background }, wcag: { AA_normal, AA_large, AAA_normal, AAA_large } }` or `{ statusOk:false, message }`

---

## JWT Utils

### 1. `decodeJwt`

**DECODE-ONLY** inspection of a JWT: splits `header.payload.signature`, strict-base64url+JSON decodes both parts, formats `iat`/`exp`/`nbf` claims, and flags `expired` when `exp` is present. **No signature verification, no secrets** — the decoded payload is untrusted and every success carries `unverified: true`. Malformed input → `statusOk:false`, never throws. Detail in [`jwt-utils.md`](jwt-utils.md).

- **Tool Name:** `decode-jwt`
- **Arguments:**
  - `token` (`string`): `header.payload.signature` string
- **Returns:** `{ statusOk, unverified: true, header, payload, signature, claimsFormatted, expired }` or `{ statusOk:false, message }`

---

## Tool Structure

Each MCP tool follows this standardized structure:

```javascript
{
  urlName: "tool-name",           // Unique identifier for the tool
  title: "Tool Title",            // Human-readable title
  description: "Description...",  // What the tool does
  inputSchema: z.object({        // Zod schema for input parameters
    param1: z.string().describe("Parameter description")
  }),
  outputSchema: z.object({       // Zod schema for output
    result: z.string().describe("Output description")
  }),
  handler: async ({ param1 }) => { // Function that executes the tool
    const result = utils.toolFunction(param1);
    return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
  }
}