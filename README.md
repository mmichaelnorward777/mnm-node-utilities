# MNM-NODE-UTILITIES V4

**A modular, capability-based, security-first utility library for Node.js applications**. Built for modern Node.js applications, automation tools, AI agents, Electron apps, CLIs, and local AI runtimes, MNM Node Utilities provides a collection of lightweight utility modules while enforcing a strict permission-based security model for file system and system-level operations.

Unlike traditional utility libraries that expose unrestricted access to the underlying operating system, this library treats security as a first-class feature. Every file system operation, child process execution, and system command can be sandboxed and restricted to explicitly allowed locations.

**Security & AI Safety**:
Built with a strict permission-based access control system, this library is ideal for integration into AI harnesses and automated systems. It ensures that all file system operations, system command executions, and child processes are strictly confined to pre-approved, safe directories. By preventing accidental or malicious access to protected system files, it mitigates risks associated with AI-generated code or unintended function calls, making it a secure foundation for automated workflows.

**No External Dependencies**:
This library doesn't require you to install any other external modules.

All modules are built as ES Modules, are lightweight, framework-agnostic, and easy to integrate into any Node.js project.

---

## What is MNM Node Utilities V4 for?

Apart from solving the following problems:

- Date manipulation
- File system helpers
- Object utilities
- URL parsing

MNM Node Utilities library was designed with great prioritization on security:

> How do we build secure and reusable runtime capabilities for Node.js applications?

The library combines commonly used utility functions with a capability-based permission system that allows developers to safely expose file system and operating system functionality without giving unrestricted access to the host machine.

This makes it particularly useful for:

- AI agents and AI runtimes
- Automation tools
- Electron applications
- CLIs
- Multi-agent systems
- Local AI models
- Secure scripting environments
- General Node.js applications

---

## Core Principles

- Security First
- Capability Based Permissions
- Zero External Dependencies
- Lightweight and Modular
- Framework Agnostic
- AI Friendly
- Cross Platform Support

---

## Security Model

Every operation in this library follows an explicit permission model.

```javascript
getUtilities({
    userAllowedPaths: [
        {
            path: "./workspace",
            permissions: "rw"
        }
    ]
});
```

This means:

- Reading outside the workspace is denied.
- Writing outside the workspace is denied.
- System commands cannot be executed unless explicitly allowed.
- Child processes are restricted to approved locations.

By default, the library operates using safe writable locations when no paths are provided, helping prevent accidental access to protected system files.




---

## Example Use Cases

AI Runtime

- Restrict AI generated code to a sandboxed workspace.
- Safely expose file system capabilities to local LLMs.
- Prevent destructive operations on host machines.

Automation Tools

- Securely execute scripts.
- Manage files and directories.
- Create portable automation workflows.

Electron Applications

- Store application data.
- Restrict user accessible directories.
- Execute trusted commands.

CLI Tools

- Create capability-based command line applications.
- Perform safe file operations.
- Build portable developer tools.


---

## What's Included?
1. [Installation](#installation)
2. [Usage](#usage)
3. Modules
    - [Date Utils](#date-utils)
    - [File System Utils](#file-system-utils)
    - [General Utils](#general-utils)
    - [JSON Utils](#json-utils)
    - [Node Utils](#node-utils)
    - [Objects/Array Utils](#objectsarray-utils)
    - [String Utils](#string-utils)
    - [URL Utils](#url-utils)
    - [Hash Utils](#hash-utils)
    - [Network Utils](#network-utils)
    - [Git Utils](#git-utils)
    - [Stats Utils](#stats-utils)
    - [Data Utils](#data-utils)
    - [Semver Utils](#semver-utils)
    - [Number Utils](#number-utils)
    - [Table Utils](#table-utils)
    - [Color Utils](#color-utils)
    - [JWT Utils](#jwt-utils)
4. [Testing](#testing)
5. [MCP Server Integration](#mcp-server-integration)
6. [License](#license)

---

## Installation

```bash
npm install mnm-node-utilities
```

Or, if you are using this locally:

```bash
git clone https://github.com/yourusername/mnm-node-utilities.git
cd mnm-node-utilities
npm install
```

---

## Usage

Import the main `getUtilities` function from the `index.js` file. You must pass a `config` object containing `userAllowedPaths` to configure the File System security permissions.

### Configuration: `userAllowedPaths`

The `userAllowedPaths` configuration determines which directories the application is allowed to access. This is critical for security, especially for the `file-system-utils`.

You can provide an array of either **Strings** or **Objects**.

#### Option 1: Simple Strings (Read-Only Default)
If you provide a string path, the library assumes **Read-Only** permissions.

```javascript
const utils = getUtilities({
    userAllowedPaths: [
        "E:/my-data/documents",
        "E:/my-data/images"
    ]
});
```

#### Option 2: Objects (Custom Permissions)
If you provide an object, you can specify granular permissions (`r`ead, `w`rite, `d`elete, `x` execute).

```javascript
const utils = getUtilities({
    userAllowedPaths: [
        {
            path: "E:/my-data/documents",
            permissions: "rwdx" // Full access
        },
        {
            path: "E:/my-data/backups",
            permissions: "rw"   // Read and Write only
        }
    ]
});
```

#### Option 3: Empty Array (Safe Defaults)
If you pass an empty array `[]` or do not provide `userAllowedPaths`, the library automatically detects **Safe Writable Paths**. This includes:
*   The User's Home Directory.
*   Application Data directories (`%APPDATA%`, `~/.config`, `~/Library/Application Support`).
*   Secondary drives (excluding the OS partition on Windows).
*   Removable media.

This ensures your app can always write to user-specific locations without needing explicit configuration, while remaining safe from accessing protected system files.

```javascript
const utils = getUtilities({
    userAllowedPaths: [] // Defaults to Safe Writable Paths
});
```

### Immutable Security Configuration

The `userAllowedPaths` configuration is immutable after the library has been initialized. Once the utility instance is created, the configured paths and their associated permissions become part of the library's internal security model and cannot be modified at runtime.

This design choice ensures that the application's security boundaries remain constant throughout its lifecycle.

#### Reasons for this implementation?

- Prevents accidental or malicious runtime modification of filesystem permissions.
- Ensures that security-sensitive operations always operate against a trusted and predictable permission set.
- Makes permission checks deterministic and easier to reason about.

#### Runtime Security

Once initialized, an application's allowed paths and permissions are locked for the lifetime of that utility instance.

```javascript
const utils = getUtilities({
    userAllowedPaths: [
        {
            path: "./workspace",
            permissions: "rwd"
        }
    ]
});

// Permissions cannot be modified at runtime.
```

#### Updating Permissions

Any changes to the configured `userAllowedPaths` require the creation of a new utility instance or a full application restart.

This behavior is intentional and follows the principle that security capabilities should be established during initialization rather than modified dynamically at runtime.


---

## Date Utils


This module provides a comprehensive suite of utility functions for date parsing, formatting, time zone conversions, date-range calculations, DST-safe date arithmetic, and cron schedules. It handles both local time and UTC/Zulu time conversions, with a specific focus on normalizing local times to specific business time zones.

### Testing the Module

To run the tests for this module, ensure you are in the project root directory and execute the following command:

```bash
npm run test-date        # parsing/formatting/timezone/arithmetic
npm run test-cron-utils  # cron parsing + DST-safe nextRuns
```

### API Reference

#### 1. `formattedDate(dateObject)`

Formats a date object into a string in the format `MM-DD-YYYY`.

*   **Arguments:**
    *   `dateObject` (`Date` | `string` | `null`): The date to format. Date strings are parsed via `getDateTimeObject`. If `null` or `undefined`, uses the current date.
*   **Returns:**
    *   `string`: The formatted date string (e.g., `"05-23-2023"`).

#### 2. `getDateTimeObject(dateTime)`

Parses various input formats into a standard JavaScript `Date` object.

*   **Arguments:**
    *   `dateTime` (`Date` | `number` | `string`): The input to parse.
        *   If `Date`: Returns the same object.
        *   If `number`: Interpreted as a Unix timestamp (milliseconds).
        *   If `string`: Expects a date string containing `-` (e.g., `"2023-05-05"`).
*   **Returns:**
    *   `Date`: A valid `Date` object.
    *   If the input is invalid, it catches the error and returns `new Date()` (current date).

#### 3. `dateTimeObject(dateObj)`

Extracts detailed components of a date and time, providing various helper methods.

*   **Arguments:**
    *   `dateObj` (`Date` | `string` | `number`): The input date.
*   **Returns:**
    *   `Object`: An object containing:
        *   `day` (`string`): Full day name (e.g., `"Friday"`).
        *   `month` (`string`): Full month name (e.g., `"May"`).
        *   `year` (`number`): The year (e.g., `2023`).
        *   `date` (`number`): The day of the month (e.g., `5`).
        *   `time` (`string`): Current time in 12-hour format (e.g., `"03:30:45 PM"`).
        *   `getCurrentTime(byTwelve)` (`Function`):
            *   `byTwelve` (`boolean`, default `true`): If `false`, returns 24-hour format.
            *   Returns: `string` (e.g., `"15:30:45"` or `"03:30:45 PM"`). Midnight is rendered as `12:xx:xx AM` and noon as `12:xx:xx PM`.
        *   `getCurrentDate(words, separator)` (`Function`):
            *   `words` (`boolean`, default `true`): If `true`, returns format like `"May 5, 2023"`. If `false`, returns numeric format like `"05/05/2023"`.
            *   `separator` (`string`, default `"/"`): Separator for numeric format.
            *   Returns: `string`.
        *   `fullDate` (`string`): Combined date and day (e.g., `"May 5, 2023 - Friday"`).
        *   `fullDateTime` (`string`): Full date, day, and time (e.g., `"May 5, 2023 - Friday - 03:30:45 PM"`).

#### 4. `getTimeElapsed(time1, time2)`

Calculates the time difference between two timestamps and returns a human-readable summary.

*   **Arguments:**
    *   `time1` (`number`): First timestamp (milliseconds).
    *   `time2` (`number`): Second timestamp (milliseconds).
*   **Returns:**
    *   `Object`:
        *   `timeElapsed` (`string`): Detailed breakdown (e.g., `"1 hours, 30 minutes, and 45.5 seconds"`).
        *   `momentsPassed` (`string`): Human-readable summary (e.g., `"1 hour has passed."`). Note: Logic handles singular/plural grammar.

#### 5. `createZuluStartDate(dateObj)`

Creates a `Date` object that reinterprets the local time components of the input date as UTC (Zulu) time — the same wall-clock reading, pinned to a `+00:00` offset.

*   **Arguments:**
    *   `dateObj` (`Date`): The local date object.
*   **Returns:**
    *   `Date`: A new `Date` object set to UTC `+00:00` with the same year, month, day, hour, minute, second, and millisecond as the input.

#### 6. `getOffsetMinutesForTimezone(timeZone)`

Calculates the timezone offset in minutes relative to UTC for a given timezone.

*   **Arguments:**
    *   `timeZone` (`string`): The IANA timezone identifier (e.g., `"UTC"`, `"America/New_York"`).
*   **Returns:**
    *   `number`: The offset in minutes (e.g., `0` for UTC, `-300` for EST).

#### 7. `toISOZeroOffset(input, tz)`

Converts a local date/time to an ISO string with a zero offset (`+00:00`) adjusted for the specified timezone. This is useful for normalizing local times to a specific business time zone before converting to UTC.

*   **Arguments:**
    *   `input` (`Date` | `string`): The date to convert.
    *   `tz` (`string`): The target timezone (e.g., `"Europe/Dublin"`).
*   **Returns:**
    *   `string` | `null`: An ISO formatted string ending in `+00:00` (e.g., `"2023-05-05T10:00:00.000+00:00"`). Returns `null` if input is invalid.

#### 8. `getHourlyDuration(numOfMinutes)`

Breaks down a total number of minutes into hours and remaining minutes.

*   **Arguments:**
    *   `numOfMinutes` (`number`): Total minutes.
*   **Returns:**
    *   `Object`:
        *   `hours` (`number`): Whole hours.
        *   `minutes` (`number`): Remaining minutes.

#### 9. `getDurationInMinutes(dateObj1, dateObj2)`

Calculates the duration in minutes between two date objects.

*   **Arguments:**
    *   `dateObj1` (`Date`): End date.
    *   `dateObj2` (`Date`): Start date.
*   **Returns:**
    *   `number`: The difference in minutes. Can be negative if `dateObj1` is before `dateObj2`.

#### 10. `localDateToSelectedTimeZone(dateObj, selectedTimeZone)`

Converts a date from the local system timezone to a selected target timezone.

*   **Arguments:**
    *   `dateObj` (`Date`): The date in local time.
    *   `selectedTimeZone` (`string`): The target IANA timezone.
*   **Returns:**
    *   `Date`: A new `Date` object representing the time in the selected timezone.

#### 11. `getFormattedTime(dateObj)`

Formats a date object into a 12-hour time string with AM/PM.

*   **Arguments:**
    *   `dateObj` (`Date`): The date object.
*   **Returns:**
    *   `string`: Formatted time (e.g., `"03:05 PM"`). Handles midnight (12 AM) and noon (12 PM) correctly.

#### 12. `getIsoFormattedTime(hours, minutes, seconds)`

Formats individual time components into an ISO-like time string with zero-padding.

*   **Arguments:**
    *   `hours` (`number`): Hour (0-23).
    *   `minutes` (`number`): Minute (0-59).
    *   `seconds` (`number`): Second (0-59).
*   **Returns:**
    *   `string`: ISO formatted time (e.g., `"01:05:09"`).

#### 13. `fixTimeStr(timeStr)`

Normalizes a time string that might be missing spaces or zero-padding.

*   **Arguments:**
    *   `timeStr` (`string`): Raw time string (e.g., `"3:05PM"` or `"15:30 PM"`).
*   **Returns:**
    *   `string`: Normalized string (e.g., `"03:05 PM"`).

#### 14. `getCurrentMonthByIndex(monthIndex)`

Returns the full name of a month based on its 0-indexed integer.

*   **Arguments:**
    *   `monthIndex` (`number`): 0 for January, 11 for December.
*   **Returns:**
    *   `string`: Full month name (e.g., `"May"`). Returns `"January"` for invalid indices.

#### 15. `getNextMonth(dateObj)`

Returns a `Date` object representing the 1st day of the next month.

*   **Arguments:**
    *   `dateObj` (`Date`): The reference date.
*   **Returns:**
    *   `Date`: The first day of the next month. Handles year rollover (e.g., December -> January of next year).

#### 16. `getPrevMonth(dateObject)`

Returns a `Date` object representing a day in the previous month. It attempts to keep the same day number, clamping to the last day of the previous month if necessary (e.g., Jan 31 -> Feb 28).

*   **Arguments:**
    *   `dateObject` (`Date`): The reference date.
*   **Returns:**
    *   `Date`: The date in the previous month.

#### 17. `getNumberOfDaysOfMonth(dateObj)`

Calculates the number of days in the month of the given date.

*   **Arguments:**
    *   `dateObj` (`Date`): Any date in the month of interest.
*   **Returns:**
    *   `number`: Number of days (e.g., `28`, `30`, `31`).

#### 18. `getFormattedDateStr(scheduledDateObj)`

Formats a date object into a readable string format.

*   **Arguments:**
    *   `scheduledDateObj` (`Date`): The date object.
*   **Returns:**
    *   `string`: Format like `"May 5, 2023"`.

#### 19. `toLocalBusinessTimeZone(dateObj, businessTimeZone)`

Converts a UTC date object to the local business time zone.

*   **Arguments:**
    *   `dateObj` (`Date`): A date object (typically UTC).
    *   `businessTimeZone` (`string`): The target IANA timezone.
*   **Returns:**
    *   `Date`: The date adjusted to the business timezone.

#### 20. `createTzScheduleObject(scheduledDate, timeOfDay, timeZone)`

Creates a comprehensive object representing a scheduled time in a specific business timezone, converting it to ISO formats. This is the core method for handling timezone-aware scheduling.

*   **Arguments:**
    *   `scheduledDate` (`string` | `Date`): The date part of the schedule (e.g., `"2023-05-05"`).
    *   `timeOfDay` (`string`): The time part (e.g., `"10:00:00"` or `"10:00:00 AM"`).
    *   `timeZone` (`string`): The business IANA timezone (e.g., `"Europe/Dublin"`).
*   **Returns:**
    *   `Object`:
        *   `lbtzDateObj` (`Date`): Date object in the business timezone.
        *   `isoStringFullDate` (`string`): Full ISO string (e.g., `"2023-05-05T02:00:00.000Z"`).
        *   `month` (`number`): Month index (0-11).
        *   `date` (`number`): Day of month.
        *   `year` (`number`): Year.
        *   `hours` (`number`): Hour (0-23).
        *   `minutes` (`number`): Minute.
        *   `seconds` (`number`): Second.
        *   `isoStringDate` (`string`): ISO date string (e.g., `"2023-05-05"`).
        *   `isoStringTime` (`string`): ISO time string (e.g., `"10:00:00.000"`).
        *   `formattedDate` (`string`): Readable date (e.g., `"May 5, 2023"`).
    *   If an error occurs, returns an error object: `{ statusOk: false, message: string, src: "createLbtzSchedule" }`.

#### 21. `getISOFormattedDate(dateObject)`

Formats a date object into an ISO-like date string.

*   **Arguments:**
    *   `dateObject` (`Date`): The date object.
*   **Returns:**
    *   `string`: Format `YYYY-MM-DD` (e.g., `"2023-05-05"`).

#### 22. `createDateRangeObject(dateObject, lastDateObject)`

Creates an object representing a date range.

*   **Arguments:**
    *   `dateObject` (`Date`): Start date.
    *   `lastDateObject` (`Date` | `null`): End date. If `null`, uses the first day of the next month.
*   **Returns:**
    *   `Object`:
        *   `formattedStartDate` (`string`): ISO start date.
        *   `formattedEndDate` (`string`): ISO end date.
        *   `nextMonthDateObject` (`Date`): The first day of the month after the end date.

#### 23. `checkDateFlow(startDate, endDate)`

Determines if the date range is moving forward in time or backward.

*   **Arguments:**
    *   `startDate` (`string` | `Date`): Start of range.
    *   `endDate` (`string` | `Date`): End of range.
*   **Returns:**
    *   `string`: `"forward"` if start is before end, `"backward"` otherwise.

#### 24. `getForwardDateRangeObjects(startDate, endDate)`

Generates an array of date range objects covering the period from start to end, month by month.

*   **Arguments:**
    *   `startDate` (`Date`): Start of range.
    *   `endDate` (`Date`): End of range.
*   **Returns:**
    *   `Array<Object>`: An array of objects returned by `createDateRangeObject`, covering each month in the range.

#### 25. `getBackwardDateRangeObjects(startDate, endDate)`

Generates an array of date range objects for a backward time range (from later date to earlier date).

*   **Arguments:**
    *   `startDate` (`Date`): The later date.
    *   `endDate` (`Date`): The earlier date.
*   **Returns:**
    *   `Array<Object>`: Array of date range objects, reversed to reflect the backward flow.

#### 26. `getDateRangeObjects(startDate, endDate)`

Automatically determines the direction of the date range and returns the appropriate array of range objects.

*   **Arguments:**
    *   `startDate` (`Date`): Start date.
    *   `endDate` (`Date`): End date.
*   **Returns:**
    *   `Array<Object>`: Array of date range objects.

#### 27. `getDateRangeObjectsWithIsoZeroOffset(startDate, endDate, timeZone)`

Similar to `getDateRangeObjects`, but adds ISO zero-offset strings for the start and end of each range in the specified timezone.

*   **Arguments:**
    *   `startDate` (`Date`): Start of range.
    *   `endDate` (`Date`): End of range.
    *   `timeZone` (`string`): Target timezone for offset calculation.
*   **Returns:**
    *   `Array<Object>`: Each object in the array includes all properties from `createDateRangeObject` plus:
        *   `ztzStartDate` (`string`): ISO string with `+00:00` for the start of the range.
        *   `ztzEndDate` (`string`): ISO string with `+00:00` for the end of the range.

**Date arithmetic & cron (mission #7, 2026-12-18)** — DST/timezone correctness is
the design center: calendar units (day/week/month/quarter/year) preserve
**wall-clock** time of day across DST, absolute units (hour and below) add real
elapsed time, month math clamps day-of-month, nonexistent wall times
(spring-forward) normalize forward, ambiguous times (fall-back) resolve to the
**earlier** instant, and bare ISO strings (no `Z`/offset) are interpreted as wall
time in `options.timeZone`. All functions return `{ statusOk: false, message }`
on bad input — they never throw. Full contracts: [`docs/date-utils.md`](docs/date-utils.md).

#### 28. `addSubtractDate(date, amount, unit, options)`

Calendar-correct arithmetic in an IANA zone (`options.timeZone`, default host zone). Units: `millisecond|second|minute|hour|day|week|month|quarter|year` (+ short aliases; plurals accepted). Example: `+1 day` across a spring-forward lands at the same local time-of-day; `+24 hours` does not.

*   **Returns:** `{ statusOk, iso, epochMs, timeZone, local: { year, month, day, hours, minutes, seconds, milliseconds, dayOfWeek, dayName }, timeOfDayExisted }`

#### 29. `datesBetween(from, to, options)`

Signed count of full units (`options.unit`, default `day`) between two dates; calendar units measure wall-date distance, absolute units real elapsed time. `09:00 → 09:00` across spring-forward = `1` day but `23` hours.

#### 30. `addBusinessDays(date, days, options)`

Signed Mon–Fri shift skipping weekends and `options.holidays` (ISO local dates), keeping time of day. The start day never counts.

#### 31–34. `startOfWeek` / `endOfWeek` / `startOfMonth` / `endOfMonth`

Timezone-aware boundaries (`options.timeZone`; weeks take `options.weekStartsOn`, `0` Sunday default). Starts at `00:00:00.000`, ends at `23:59:59.999` wall time; `endOfMonth` is leap-safe.

#### 35. `parseCron(expression)`

Vixie 5-field grammar: `*`, numbers, `a-b` ranges (no wrap), lists, `*/n` and `a-b/n` steps, `JAN–DEC`/`SUN–SAT` names, dayOfWeek `7` = Sunday. Returns each field's allowed values plus `domRestricted`/`dowRestricted` (Vixie OR-semantics when both day fields are restricted). Invalid → `{ statusOk: false, message }`.

#### 36. `nextRuns(expression, timeZone, count, options)`

Up to 1000 upcoming fire times, DST-correct: gap labels (spring-forward) never fire; a repeated fall-back label fires once at the earlier instant. `options.after` (default now); returns `{ statusOk, expression, timeZone, runs: [{ iso, epochMs, local }] }` with an explanatory `message` for impossible expressions (e.g. February 31).

---

## File System Utils

This module provides a secure wrapper around Node.js `fs` and `path` operations. It enforces a permission-based access control system defined by `userAllowedPaths`. All operations check if the target path is within the allowed paths and if the user has the specific permission (read, write, delete, execute) for that path.

**Security & Error Handling:**

To ensure data safety and strict access control, all file system operations are governed by the `userAllowedPaths` configuration. If a requested path is not explicitly included in this list, or if the user lacks the necessary permission (read, write, delete, or execute) for that path, the function will immediately **throw an Error** with the message `"Denied Access Error"`.

*   **No Silent Failures:** Functions will never return `undefined` or a failure object to indicate permission denial. This design choice ensures that security breaches are never accidentally ignored.
*   **Boundary-Safe Path Containment:** A path is only considered "contained" in an allowed root when it is the root itself or a true child of it (i.e., the root followed by a path separator). A sibling like `F:/foobar` is **not** covered by a permission granted for `F:/foo`. On Windows, comparisons are case-insensitive.
*   **Required Error Handling:** Consumers of this library **must** wrap their file system calls in `try/catch` blocks to handle potential permission errors gracefully.
*   **Automatic Safe Path Resolution:** If no `userAllowedPaths` are provided (or an empty array is passed), the library automatically initializes a secure set of writable paths. This includes:
    *   The user's Home Directory.
    *   The Application Data directory (e.g., `~/.config` on Linux/Mac, `%APPDATA%` on Windows).
    *   Secondary drives (excluding the primary OS partition on Windows).
    *   Removable media (mounted volumes on macOS/Linux).
    
    This ensures that the application always operates within a safe, user-writable context by default, preventing accidental access to protected system files.

### Testing the Module

To run the tests for this module, ensure you are in the project root directory and execute the following command:

```bash
npm run test-file-system
```

### API Reference

#### 1. `getUserAllowedPathsByPermissionType(permissionType)`

Returns an array of all allowed paths that grant the specified permission type.

*   **Arguments:**
    *   `permissionType` (`string`): The type of permission to filter by. Common values: `"read"`, `"write"`, `"delete"`, `"execute"`.
*   **Returns:**
    *   `Array<Object>`: An array of permission objects (from the internal `Map`) that have the requested permission set to `true`.
*   **Throws:**
    *   None.

#### 2. `getUserAllowedPaths()`

Returns an array of all allowed paths configured for the user.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `Array<Object>`: An array of permission objects containing `path`, `read`, `write`, `delete`, and `execute` properties.
*   **Throws:**
    *   None.

#### 3. `getUserFsPermission(dirPath)`

Determines if a specific path falls within any of the user's allowed paths and returns the permissions for that path.

*   **Arguments:**
    *   `dirPath` (`string`): The file or directory path to check.
*   **Returns:**
    *   `Object` | `undefined`: The permission object for the containing allowed path, or `undefined` if the path is not within any allowed root.
*   **Throws:**
    *   None.

#### 4. `checkDirPathPermissions(dirPath, permissionType)`

A convenience function to check if a specific path has a specific permission.

*   **Arguments:**
    *   `dirPath` (`string`): The file or directory path to check.
    *   `permissionType` (`string`): The permission to check (e.g., `"read"`, `"write"`).
*   **Returns:**
    *   `boolean`: `true` if the path is allowed and has the permission; `false` otherwise.
*   **Throws:**
    *   None.

#### 5. `mimeTypes`

A constant object mapping file extensions to their MIME types.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `Object`: An object where keys are extensions (e.g., `"jpg"`) and values are MIME types (e.g., `"image/jpeg"`).
*   **Throws:**
    *   None.

#### 6. `baseName(fileName, ...args)`

Returns the last portion of a path, similar to `path.basename`.

*   **Arguments:**
    *   `fileName` (`string`): The path to process.
    *   `...args` (`string`): Additional arguments passed to `path.basename` (e.g., suffix to remove).
*   **Returns:**
    *   `string`: The base name of the file.
*   **Throws:**
    *   `Error`: Only if the `fileName` exists in the filesystem and the user lacks "read" permission. If the file does not exist or is a pure string, it proceeds without checking permissions.

#### 7. `fileExists(fileName)`

Checks if a file or directory exists at the given path.

*   **Arguments:**
    *   `fileName` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it exists, `false` if it does not.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 8. `isFile(p)`

Checks if the given path is a file.

*   **Arguments:**
    *   `p` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it is a file, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 9. `isDirectory(dirPath)`

Checks if the given path is a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it is a directory, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 10. `getParentDir(filePath)`

Returns the parent directory of the given file path.

*   **Arguments:**
    *   `filePath` (`string`): The file path.
*   **Returns:**
    *   `string` | `null`: The parent directory path, `null` if it doesn't exist (or root).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 11. `getFileExt(filePath)`

Returns the file extension of the given path.

*   **Arguments:**
    *   `filePath` (`string`): The file path.
*   **Returns:**
    *   `string`: The file extension (including the dot, e.g., `.txt`).
*   **Throws:**
    *   None. (Note: This function does *not* check permissions in the current code).

#### 12. `readdir(dirPath, options)`

Asynchronously reads the contents of a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for `fs.promises.readdir` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string, data: Array<string> }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 13. `readdirSync(dirPath, options)`

Synchronously reads the contents of a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for `fs.readdirSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string, data: Array<string> }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 14. `mkdir(dirPath, options)`

Asynchronously creates a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the new directory.
    *   `options` (`Object`): Options for `fs.promises.mkdir` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 15. `mkdirSync(dirPath, options)`

Synchronously creates a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the new directory.
    *   `options` (`Object`): Options for `fs.mkdirSync` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 16. `deleteDir(dirPath, options)`

Asynchronously deletes a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory to delete.
    *   `options` (`Object`): Options for `fs.promises.rm` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 17. `deleteDirSync(dirPath, options)`

Synchronously deletes a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory to delete.
    *   `options` (`Object`): Options for `fs.rmSync` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 18. `readFile(filePath, options)`

Asynchronously reads the content of a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for `fs.promises.readFile` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string, data: string | Buffer }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 19. `readFileSync(filePath, options)`

Synchronously reads the content of a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for `fs.readFileSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string, data: string | Buffer }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 20. `writeFile(filePath, data, options)`

Asynchronously writes data to a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to write.
    *   `options` (`Object`): Options for `fs.promises.writeFile` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 21. `writeFileSync(filePath, data, options)`

Synchronously writes data to a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to write.
    *   `options` (`Object`): Options for `fs.writeFileSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 22. `deleteFile(filePath)`

Asynchronously deletes a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "successful", result: true, message: string }`
        *   On failure: `{ status: "unchanged", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 23. `deleteFileSync(filePath)`

Synchronously deletes a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 24. `getFileSize(filePath)`

Asynchronously gets the size of a file in bytes.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Promise<number>` | `Promise<false>`: The size in bytes, or `false` if the file does not exist.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 25. `isFileEmpty(filePath, options)`

Asynchronously checks if a file is empty.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for reading the file.
*   **Returns:**
    *   `Promise<boolean>`: `true` if the file is empty, `false` if it has content.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 26. `isFileEmptySync(filePath, options)`

Synchronously checks if a file is empty.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for reading the file.
*   **Returns:**
    *   `boolean`: `true` if the file is empty, `false` if it has content.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 27. `isDirectoryEmpty(dirPath, options)`

Asynchronously checks if a directory is empty.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for reading the directory.
*   **Returns:**
    *   `Promise<boolean>`: `true` if the directory is empty, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 28. `isDirectoryEmptySync(dirPath, options)`

Synchronously checks if a directory is empty.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for reading the directory.
*   **Returns:**
    *   `boolean`: `true` if the directory is empty, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 29. `getAllFilesFromDirectory(dirPath, fileExt)`

Asynchronously retrieves a list of files in a directory, optionally filtered by extension.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `fileExt` (`string`): Optional extension filter (e.g., `".txt"`).
*   **Returns:**
    *   `Promise<Array<string>>`: An array of filenames (not full paths).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 30. `getAllFilesFromDirectorySync(dirPath, fileExt)`

Synchronously retrieves a list of files in a directory, optionally filtered by extension.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `fileExt` (`string`): Optional extension filter (e.g., `".txt"`).
*   **Returns:**
    *   `Array<string>`: An array of filenames (not full paths).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 31. `getAllDirsFromDirectory(dirPath)`

Asynchronously retrieves a list of subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
*   **Returns:**
    *   `Promise<Array<string>>`: An array of subdirectory names.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 32. `getAllDirsFromDirectorySync(dirPath)`

Synchronously retrieves a list of subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
*   **Returns:**
    *   `Array<string>`: An array of subdirectory names.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 33. `getAllFilesRecursively(dirPath, excludedFolders)`

Asynchronously retrieves all files in a directory tree.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `excludedFolders` (`Array<string>`): Names of folders to skip.
*   **Returns:**
    *   `Promise<Array<Object>>`: An array of file objects with `name`, `parentDir`, `fileType`, `path`, and `includedFiles` (if directory).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 34. `getAllFilesRecursivelySync(dirPath, excludedFolders)`

Synchronously retrieves all files in a directory tree.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `excludedFolders` (`Array<string>`): Names of folders to skip.
*   **Returns:**
    *   `Array<Object>`: An array of file objects with `name`, `parentDir`, `fileType`, `path`, and `includedFiles` (if directory).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 35. `deleteAllFilesInDirPath(dirPath, recursive)`

Asynchronously deletes all files in a directory, optionally recursing into subdirectories.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes files in subdirectories too. Defaults to `false` (recursion is explicit opt-in).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }` (failures inside subdirectories are propagated to the overall result)
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 36. `deleteAllDirsInDirPath(dirPath, options)`

Asynchronously deletes all subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `options` (`Object`): Options for deletion.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 37. `deleteAllInDirPath(dirPath)`

Asynchronously deletes all files and directories inside a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 38. `deleteAllEmptyFilesInDirectory(dirPath, recursive)`

Asynchronously deletes all empty files in a directory, optionally recursing.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes empty files in subdirectories. Defaults to `false`.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 39. `deleteAllEmptyDirsInDirectory(dirPath, recursive)`

Asynchronously deletes all empty directories in a directory, optionally recursing.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes empty directories in subdirectories. Defaults to `false`.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 40. `getMimeType(file)`

Gets the MIME type for a file based on its extension.

*   **Arguments:**
    *   `file` (`string`): The file path or filename.
*   **Returns:**
    *   `string` | `null`: The MIME type, or `null` if the extension is not found in the `mimeTypes` map.
*   **Throws:**
    *   `Error`: If the path is provided, exists in the filesystem, is a directory, or if a filename is provided without an extension.

#### 41. `getFileExtensionsByMimeType(mimeType)`

Gets all file extensions associated with a specific MIME type.

*   **Arguments:**
    *   `mimeType` (`string`): The MIME type (e.g., `"image/png"`).
*   **Returns:**
    *   `Array<string>`: An array of extensions (e.g., `["png"]`).
*   **Throws:**
    *   None.

#### 42. `getSpecifiedExt(url, fileExtensions)`

Finds the first extension from a list that appears in the URL.

*   **Arguments:**
    *   `url` (`string`): The URL or filename.
    *   `fileExtensions` (`Array<string>`): List of extensions to check.
*   **Returns:**
    *   `string`: The first matching extension found in the URL.
*   **Throws:**
    *   None.

#### 43. `createDirPath(...args)`

Asynchronously creates a directory path if it does not exist.

*   **Arguments:**
    *   `...args` (`string`): Parts of the path to join and create. (A single array of parts is also accepted.)
*   **Returns:**
    *   `Promise<string>`: The created directory path, normalized to forward slashes (`/`).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 44. `appendFile(filePath, data, options)`

Asynchronously appends data to a file (JSONL-friendly — no read-modify-write cycle).

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to append.
    *   `options` (`Object`): Options for `fs.promises.appendFile` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 45. `appendFileSync(filePath, data, options)`

Synchronously appends data to a file. Same contract as `appendFile`.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to append.
    *   `options` (`Object`): Options for `fs.appendFileSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`: `{ result: true, status: "success", message: string }` or `{ result: false, status: "failed", message: string, reason: string }`.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 46. `searchInFiles({ path, pattern, filePattern, caseSensitive, contextLines, maxMatches, maxPerFile, excludedDirs, maxFileSizeBytes, cursor, onProgress })`

Regex search over a permission-gated directory tree. Binary files (containing a NUL byte) and files larger than `maxFileSizeBytes` (default `2,000,000`) are skipped.

*   **Arguments (options object):**
    *   `path` (`string`): Root directory to search — needs "read".
    *   `pattern` (`string`): JavaScript regular expression, matched per line.
    *   `filePattern` (`string`, optional): Glob over file base names — subset: `*`, `?`, `**` (no braces, character classes, or extended globs).
    *   `caseSensitive` (`boolean`, optional): Default `false`.
    *   `contextLines` (`number`, optional): Attach `context` (lines before + the match + after) to each match. Default `0`.
    *   `maxMatches` (`number`, optional): Total cap, default `200`.
    *   `maxPerFile` (`number`, optional): Per-file cap, default `50`.
    *   `excludedDirs` (`string[]`, optional): Directory names to skip anywhere in the tree.
    *   `maxFileSizeBytes` (`number`, optional): files larger than this are skipped (default `2,000,000`).
    *   `cursor` (`string`, optional): Continuation cursor — `"start"` for page 0, then follow `nextCursor` to page past the cap (walk-order pages; omit for the legacy capped output, unchanged bit-for-bit).
    *   `onProgress` (`Function`, optional): Fires once per scanned file (`{ unit, phase, path }`); exceptions are swallowed (progress is best-effort). Over MCP this feeds `notifications/progress`.
*   **Returns:**
    *   `Promise<Object>`: `{ matches: [{ file, line, text, context? }], truncated, filesScanned, nextCursor?, error? }` — `file` paths are root-relative and forward-slash separated; `truncated` is `true` when a cap cut results (with `cursor`: more matches remain). An invalid regex/cursor or a walk failure sets `error` instead of throwing. Symlinks/junctions are never followed (see File System docs, "Tree-walk semantics").
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 47. `findFilesByPattern({ root, pattern, excludedDirs, maxResults, cursor })`

Glob file discovery.

*   **Arguments (options object):**
    *   `root` (`string`): Directory to walk — needs "read".
    *   `pattern` (`string`): Glob. Without `/` it matches **base names at any depth** (`"*.js"` finds `src/a.js`); with `/` it matches the root-relative path (`"src/**/*.ts"`). Subset: `*`, `?`, `**` — braces, character classes, and extended globs are **not** supported; every other character is literal. The hand-rolled matcher is identical on every Node version (≥ 18), so results are deterministic.
    *   `excludedDirs` (`string[]`, optional): Directory names to skip anywhere.
    *   `maxResults` (`number`, optional): Cap, default `1000`.
    *   `cursor` (`string`, optional): Continuation cursor (same flow as `searchInFiles`). Paginated pages come back in **walk order** (a partial page cannot be globally sorted); without `cursor` the output stays sorted, capped, and gains no `nextCursor` field (legacy contract unchanged).
*   **Returns:**
    *   `Promise<Object>`: `{ matches: string[], truncated, nextCursor?, error? }` — root-relative, forward-slash separated; **sorted** when not paginating, **walk-order pages** when paginating (both deterministic for an unchanged tree). Symlinks/junctions are never followed — no link-escape, no link-loop hangs.
*   **Throws:**
    *   `Error`: If the root is not allowed or lacks "read" permission.

#### 48. `tree({ root, depth, includeFiles, includeSizes, excludedDirs, maxEntries })`

Permission-gated directory tree — nested, deterministic, fail-safe caps.

*   **Arguments (options object):**
    *   `root` (`string`): Directory to walk — needs "read".
    *   `depth` (`number`, optional): Max levels (`1` = top level only); a directory at the cap is marked `truncated: true` with no children.
    *   `includeFiles` (`boolean`, optional, default `true`) / `includeSizes` (`boolean`, optional, default `false`).
    *   `excludedDirs` (`string[]`, optional): Names to skip anywhere; `maxEntries` (`number`, optional, default `1000`) aborts the walk fail-safe with `truncated: true`.
*   **Returns:**
    *   `Promise<Object>`: `{ root, entries, entryCount, truncated, error? }` — nested nodes `{ name, path, type, children?, size? }`, **dirs-first sorted**, `path` root-relative with forward slashes. Symlinks/junctions skipped (same walker semantics as #46/#47).
*   **Throws:**
    *   `Error`: If the root is not allowed or lacks "read" permission.

---

## General Utils

This module provides a set of general-purpose utility functions for common programming tasks such as ID generation, array processing, time delays, string manipulation, and condition waiting. It is designed to be lightweight and framework-agnostic.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-general-utils
```

### API Reference

#### 1. `generateUuid(num, algorithm)`

Generates a unique string identifier (UUID-formatted).

*   **Arguments:**
    *   `num` (`number`, optional): The radix for the generated characters — an **integer between 2 and 36** (default `16` for hexadecimal). Ignored in `rfc4122` mode (even out-of-range); rejected with a `RangeError` in `pseudo` mode.
    *   `algorithm` (`string`, optional): `"rfc4122"` (default since 4.0.0 — crypto-random UUIDv4 via `crypto.randomUUID()`, `num` ignored) or `"pseudo"` (legacy time-seeded generator, keeps the configurable radix; collision-prone, opt-in only).
*   **Returns:**
    *   `string`: By default a spec-shaped UUIDv4 (e.g., `"e3b0c442-98fc-4a10-95b2-2b5a0e3c1f7d"`); in `"pseudo"` mode the legacy UUID-shaped alphanumeric string.
*   **Throws:**
    *   `RangeError`: in `"pseudo"` mode when `num` is not an integer between 2 and 36.

#### 2. `waitForCondition({ conditionCallback, onTrueCallback, messageCallback, timeout })`

Polls a condition at a fixed interval (10ms) until it returns `true`, then executes a callback and resolves the promise. The wait is bounded: if the condition is not met within `timeout` milliseconds, polling stops and the promise resolves with a timed-out status (it never loops forever).

*   **Arguments:**
    *   `conditionCallback` (`Function`): A function that returns a boolean (sync or async — Promises are awaited before evaluation). If `true`, the waiting stops.
    *   `onTrueCallback` (`Function`, optional): Executed once when the condition becomes true.
    *   `messageCallback` (`Function`, optional): Executed periodically (every 10 loops, i.e. roughly every 100ms) to allow for progress updates or logging.
    *   `timeout` (`number`, optional): Maximum wait time in milliseconds (default `30000`).
*   **Returns:**
    *   `Promise<Object>`: Resolves with `{ status: "success" }` when the condition is met, or `{ status: "timed out" }` if the timeout elapses first.
*   **Throws:**
    *   None. (Failure to meet the condition is reported via the resolved status object).

#### 3. `moderator(arr, callback, bulkCount)`

Processes an array in chunks (batches) to avoid blocking the event loop with large synchronous operations.

*   **Arguments:**
    *   `arr` (`Array`): The array to process.
    *   `callback` (`Function`): An async function called for each chunk. Signature: `(chunk, firstIndex, lastIndex, globalIndex)`.
    *   `bulkCount` (`number`, optional): The size of each chunk (default `5`).
*   **Returns:**
    *   `Promise<Object>`: Resolves with `{ status: "success" }` when all chunks have been processed.
*   **Throws:**
    *   None.

#### 4. `slowDown(timeDelay)`

Pauses execution for a specified amount of time.

*   **Arguments:**
    *   `timeDelay` (`number`, optional): The delay in milliseconds (default `7747`).
*   **Returns:**
    *   `Promise<void>`: Resolves after the delay.
*   **Throws:**
    *   None.

#### 5. `enumerate(arr, and)`

Formats an array of strings into a grammatically correct list (e.g., `"A, B, and C"`).

*   **Arguments:**
    *   `arr` (`Array`): The array of strings to enumerate.
    *   `and` (`boolean`, optional): If `true`, uses `"and"` as the last connector; otherwise uses `"or"`. (Default `false`).
*   **Returns:**
    *   `string` | `undefined`:
        *   If `arr.length === 0`: `undefined`.
        *   If `arr.length === 1`: The single item.
        *   If `arr.length === 2`: `"A or B"` (or `"A and B"`).
        *   If `arr.length > 2`: `"A, B, or C"` (or `"A, B, and C"`).
*   **Throws:**
    *   None.

#### 6. `getRandomNumber(min, max)`

Generates a random integer within the range `[min, max)`.

*   **Arguments:**
    *   `min` (`number`, optional): The lower bound (inclusive). Default `0`.
    *   `max` (`number`, optional): The upper bound (exclusive). Default `10`. (If `max < min`, the bounds are swapped.)
*   **Returns:**
    *   `number`: A random integer in `[min, max)`. For example, `getRandomNumber(5, 10)` returns values from `5` to `9`. Integer bounds use the CSPRNG (`crypto.randomInt`, uniform); non-finite input falls back to the legacy `Math.random` path and returns `NaN`, as before.
*   **Throws:**
    *   None.

#### 7. `replaceWithForwardSlash(str)`

Replaces all backslashes (`\`) in a string with forward slashes (`/`).

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The normalized string.
*   **Throws:**
    *   None.

#### 8. `debounce(fn, delay)`

Creates a debounced version of the provided function that delays invoking `fn` until after `delay` milliseconds have elapsed since the last time the debounced function was invoked.

*   **Arguments:**
    *   `fn` (`Function`): The function to debounce.
    *   `delay` (`number`, optional): The delay in milliseconds (default `2500`).
*   **Returns:**
    *   `Function`: The debounced function.
*   **Throws:**
    *   None.

#### 9. `getNumericValue(str)`

Extracts the first numeric value (integer or decimal, optionally with commas) from a string.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `number` | `NaN`: The extracted number, or `NaN` if no number is found.
*   **Throws:**
    *   None.

#### 10. `getValidatedStringValue(input)`

Converts a value to a string, but returns `null` if the input is `null` or `undefined`.

*   **Arguments:**
    *   `input` (`any`): The value to convert.
*   **Returns:**
    *   `string` | `null`: The string representation of the input, or `null`.
*   **Throws:**
    *   None.

---

## JSON Utils

This module provides utilities for parsing JSON strings and managing simple JSON files on the disk. It is designed for lightweight data persistence scenarios where you need to store and retrieve arrays of objects without requiring a full database.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-json-utils
```

### API Reference

#### 1. `parseValidatedJSON(inputValue)`

Attempts to parse a string as JSON. If parsing fails, it returns the original input value unchanged, preventing errors from crashing the application.

*   **Arguments:**
    *   `inputValue` (`string`): The string to parse.
*   **Returns:**
    *   `any`: The parsed JavaScript value (Object, Array, String, Number, etc.), or the original `inputValue` if it is not valid JSON.
*   **Throws:**
    *   None.

#### 2. `createJsonFileObject(targetPath, fileName)`

Creates a helper object to manage a JSON file. This helper automatically initializes the file with an empty array `[]` if it does not exist, and provides methods to read, append, and clear data.

*   **Arguments:**
    *   `targetPath` (`string`): The directory path where the JSON file will be stored.
    *   `fileName` (`string`): The name of the JSON file (e.g., `"data.json"`).
*   **Returns:**
    *   `Object`: An instance with the following methods:
        *   `getSavedData()`: Returns the current content of the file as an Array.
        *   `addData(data, newData?)`: Appends data to the existing array.
        *   `clearData()`: Clears the file, setting its content to an empty array `[]`.
*   **Throws:**
    *   None.

##### Methods of the returned JsonFile Object

###### `getSavedData()`
Retrieves the data stored in the JSON file.
*   **Returns:**
    *   `Promise<Array | null>`: The array of objects stored in the file, or `null` if the file cannot be read (e.g., missing or unreadable).

###### `addData(data, newData)`
Adds items to the stored array.
*   **Arguments:**
    *   `data` (`Array` | `any`): The items to add — an array of items, or a single item (non-array values are wrapped automatically).
    *   `newData` (`boolean`, optional): If `true`, replaces the existing data with `data` instead of appending. If `false` (default), appends `data` to the existing array.
*   **Returns:**
    *   `Promise<Object>`: A result object indicating success or failure (e.g., `{ status: "success", result: true }`).

###### `clearData()`
Clears all data from the file by writing an empty array `[]`.
*   **Returns:**
    *   `Promise<Object>`: A result object indicating success or failure.

---

## Node Utils

This module provides utilities for interacting with the Node.js runtime and the operating system. It focuses on process management, system command execution with security checks, and platform-specific directory resolution.

**Security Note:**
The `runSystemCommand` function enforces permission-based access control. It only executes commands if the target directory (canonicalized via `fs.realpathSync` to defeat symlink tricks) is explicitly allowed in the `userAllowedPaths` configuration with `"execute"` permissions. If permissions are denied, it returns a resolved Promise with an error object instead of throwing.

Beyond permissions, the command itself is filtered: command chaining (`;`, `&&`, `|`, newlines) is rejected; banned binaries (e.g., `git`, `rm`, `sh`, `powershell`, `sudo`) are rejected — the lookup normalizes the command token to its bare lowercase basename with any `.exe`/`.cmd`/`.bat`/`.com` extension stripped, so `git.exe`, `cmd.exe`, and `./git` all hit the same bans; directory override flags (`--prefix`, `-g`, `--target`) and out-of-bounds paths (`..`, leading `/`, drive-rooted paths) are rejected; and finally the command and every argument must contain only `A-Z a-z 0-9 . _ - / \ , : + @ ~`, which excludes all shell metacharacters, so arguments cannot be interpreted as redirections or injections. On Windows the sanitized command runs as a single concatenated string through `cmd.exe` (required to resolve `.cmd`/`.bat` shims such as `npm`). The child process environment is stripped to `PATH` only, and commands are killed after 90 seconds.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-node-utils
```

### API Reference

#### 1. `spawnOnChildProcess(filePath)`

Spawns a new Node.js child process by forking the specified JavaScript file. It sets up default listeners for `message`, `error`, and `close` events.

*   **Arguments:**
    *   `filePath` (`string`): The path to the Node.js script to fork.
*   **Returns:**
    *   `ChildProcess`: The child process object.
*   **Throws:**
    *   `Error`: If the file at `filePath` does not exist or is not a valid module.

#### 2. `getAppDataDirPath()`

Returns the platform-specific path for application data storage. This path is typically used for storing configuration files or persistent app data.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `string`: The absolute path to the application data directory.
        *   **Windows:** `%APPDATA%` (or `~/AppData/Roaming`).
        *   **Linux:** `$XDG_CONFIG_HOME` (or `~/.config`).
        *   **macOS:** `~/Library/Application Support`.
*   **Throws:**
    *   `Error`: If the platform is unsupported.

#### 3. `runSystemCommand(command, cwd)`

Executes a system command within a restricted working directory, verifying execution path boundaries, sanitizing arguments, and stripping environment variables to prevent host machine compromise. Commands are killed after a 90-second timeout.

*   **Arguments:**
    *   `command` (`string`): The command to execute (e.g., `"echo hello"`).
    *   `cwd` (`string`): The target working directory where the execution boundary should be enforced.
*   **Returns:**
    *   `Promise<Object>`:  (All results resolve the Promise; there are no active rejections).
        *   **On Success:**
            ```javascript
            {
                statusOk: true,
                message: "Execution finished successfully within workspace boundaries.",
                stdout: string,   // Standard output
                stderr: string    // Standard error (usually empty on success)
            }
            ```
        *   **On Any Failure (permission denied, invalid directory, security filter violation, banned binary/flag, non-zero exit, start failure, timeout):**
            ```javascript
            {
                statusOk: false,
                message: string,      // Why the command was blocked or failed
                stderr?: string       // Captured stderr when the process ran and errored
            }
            ```
*   **Throws:**
    * None. All failures are reported via the resolved error object.
    * Security Restrictions Enforced Automatically:
    * Physical Path Checking: Forces resolution of symbolic links and directory shortcuts via physical canonicalization before checking permissions.
    * Command Chaining Block: Instantly rejects any payload utilizing tokens like ;, &&, or |.
    * Binary Restrictions: Explicitly denies entry points for git, rm, shell interpreters (sh, bash, cmd, powershell), and similar primitives. The lookup normalizes the command token to its bare lowercase basename with any `.exe`/`.cmd`/`.bat`/`.com` extension stripped, so `git.exe`, `GIT`, `cmd.exe`, and `./git` hit the same bans.
    * Override Flags: Directory-override flags (`--prefix`, `-g`, `--global`, `--target`, `-t`, `--root`) are rejected in arguments — checked against the flag **name** (the part before `=`), so value-attached forms like npm's `--prefix=./elsewhere` or pip's `-t=path` hit the same bans as the bare flags.
    * Argument Character Whitelist: After the filters above, the command and every argument may only contain `A-Z a-z 0-9 . _ - / \ , : + @ ~`. Shell metacharacters (`>`, `<`, `&`, `|`, `%`, quotes, etc.) cannot reach the shell, so arguments can never become redirections or injections. On Windows the sanitized command runs as one concatenated string through `cmd.exe` — required to resolve `.cmd`/`.bat` shims such as `npm` — without the DEP0190 args-concatenation hazard.
    * Secret Masking: The child process environment is stripped to `PATH` only, hiding host credentials from the child runtime process context.


---

## Objects/Array Utils

This module provides utilities for manipulating objects and arrays. It includes functions for retrieving nested properties, sorting, comparing, merging, and filtering objects and arrays. It is designed to simplify complex data operations in JavaScript applications.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-objects-array-utils
```

### API Reference

#### 1. `getValidatedPropValues(obj, propNames, callback)`

Retrieves a value from a nested object using an array of property names. It also allows you to monitor the traversal via a callback.

*   **Arguments:**
    *   `obj` (`Object`): The object to search.
    *   `propNames` (`Array<string>`): An array of keys representing the path (e.g., `['user', 'profile', 'name']`).
    *   `callback` (`Function`, optional): A function called at each step of the traversal with the current value.
*   **Returns:**
    *   `any` | `null`: The value found at the end of the path, or `null` if any key in the path is missing.
*   **Throws:**
    *   None.

#### 2. `isObjectInArray(object, array, keysToBeChecked)`

Checks if an object exists in an array. By default, it compares all keys. If `keysToBeChecked` is provided, it only compares those specific keys.

*   **Arguments:**
    *   `object` (`Object`): The object to find.
    *   `array` (`Array<Object>`): The array to search.
    *   `keysToBeChecked` (`Array<string>`, optional): Specific keys to compare. If empty, all keys are compared.
*   **Returns:**
    *   `boolean`: `true` if the object is found; `false` otherwise.
*   **Throws:**
    *   None.

#### 3. `getAllObjectKey objects)`

Returns a unique array of all keys present in any of the objects within the provided array.

*   **Arguments:**
    *   `objects` (`Array<Object>`): An array of objects.
*   **Returns:**
    *   `Array<string>`: An array of unique key names.
*   **Throws:**
    *   None.

#### 4. `sortObjectsByDate(arr, datePropName, asc)`

Sorts an array of objects based on a date property.

*   **Arguments:**
    *   `arr` (`Array<Object>`): The array to sort.
    *   `datePropName` (`string`, optional): The key containing the date (default `"dateCreated"`).
    *   `asc` (`boolean`, optional): `true` for ascending, `false` for descending (default `true`).
*   **Returns:**
    *   `Array<Object>`: The sorted array (mutates the original array).
*   **Throws:**
    *   None.

#### 5. `sortObjectsByPropName(arr, propName, asc)`

Sorts an array of objects based on a specific property value (supports numbers and strings).

*   **Arguments:**
    *   `arr` (`Array<Object>`): The array to sort.
    *   `propName` (`string`): The key to sort by.
    *   `asc` (`boolean`, optional): `true` for ascending, `false` for descending (default `true`).
*   **Returns:**
    *   `Array<Object>`: The sorted array (mutates the original array).
*   **Throws:**
    *   None.

#### 6. `objectToString(object, delimiter)`

Converts an object into a human-readable string. It uses `toNormalString` to format keys and values nicely.

*   **Arguments:**
    *   `object` (`Object`): The object to convert.
    *   `delimiter` (`string`, optional): The separator between key-value pairs (default `", "`).
*   **Returns:**
    *   `string`: A formatted string (e.g., `"Name : John, Age : 30"`).
*   **Throws:**
    *   None.

#### 7. `isObjectUnique(obj, objectsArray, keys)`

Checks if an object is unique within an array — i.e., it does not match any object in the array. Matching means two objects are equal on **all** compared keys (the same comparison `isObjectInArray` performs), so an object that differs from every array item on at least one compared key is unique.

*   **Arguments:**
    *   `obj` (`Object`): The object to check.
    *   `objectsArray` (`Array<Object>`): The array to compare against.
    *   `keys` (`Array<string>`, optional): Specific keys to check for uniqueness. If empty, all keys of `obj` are checked.
*   **Returns:**
    *   `boolean`: `true` if the object is unique; `false` if it matches an object in the array.
*   **Throws:**
    *   None.

#### 8. `filterUnlistedObjects(localObjects, allObjects, keys)`

Filters an `allObjects` array to exclude any objects that are present in `localObjects`.

*   **Arguments:**
    *   `localObjects` (`Array<Object>`): The "local" or excluded objects.
    *   `allObjects` (`Array<Object>`): The full list of objects.
    *   `keys` (`Array<string>`, optional): Specific keys to use for comparison.
*   **Returns:**
    *   `Array<Object>`: The filtered array containing only unique objects.
*   **Throws:**
    *   None.

#### 9. `shuffleArr(arr)`

Randomly shuffles an array using the Fisher-Yates algorithm.

*   **Arguments:**
    *   `arr` (`Array`): The array to shuffle.
*   **Returns:**
    *   `Array`: The shuffled array (mutates the original array).
*   **Throws:**
    *   None.

#### 10. `objectCompare(target, src, arrayInclusion)`

Compares two objects. It supports nested object comparison via dot notation and can handle array values (either exact match or subset inclusion).

*   **Arguments:**
    *   `target` (`Object`): The target object.
    *   `src` (`Object`): The source object to compare against.
    *   `arrayInclusion` (`boolean`, optional): If `true`, array values in `src` are checked for inclusion in `target` arrays. If `false`, they must be identical (default `true`).
*   **Returns:**
    *   `boolean`: `true` if `src` is considered equal to/included in `target`; `false` otherwise.
*   **Throws:**
    *   None.

#### 11. `assignProps(target, source)`

Recursively assigns properties from `source` to `target`. If a property in `source` is an object (or array) and the corresponding property in `target` is not, it is initialized with the **same container type** as the source (`[]` for arrays, `{}` for objects) before merging. `null` is treated as a leaf value and assigned as-is (it is not replaced by an empty object). Mutates and returns `target`.

*   **Arguments:**
    *   `target` (`Object`): The object to assign properties to.
    *   `source` (`Object`): The object to assign properties from.
*   **Returns:**
    *   `Object`: The modified `target` object.
*   **Throws:**
    *   None.

#### 12. `deepMerge(target, ...sources)`

Deeply merges one or more source objects into the target object. It creates nested objects as needed and overwrites scalar values.

*   **Arguments:**
    *   `target` (`Object`): The target object to merge into.
    *   `...sources` (`Object`): One or more source objects.
*   **Returns:**
    *   `Object`: The modified `target` object.
*   **Throws:**
    *   None.

---

## String Utils

This module provides a set of utility functions for string manipulation, including formatting, case conversion, slug generation, and abbreviation extraction. These utilities are essential for preparing data for URLs, database keys, or user-facing display text.

### Testing the Module

To run the tests for this module, ensure you are in the project root directory and execute the following command:

```bash
npm run test-string-utils
```

### API Reference

#### 1. `toUrl(str)`

Converts a string into a URL-friendly slug by lowercasing, trimming, removing special characters, and replacing spaces with hyphens.

*   **Arguments:**
    *   `str` (`string`): The input string to convert.
*   **Returns:**
    *   `string`: A URL-safe slug (e.g., `"hello-world"`).
*   **Throws:**
    *   None.

#### 2. `toCapitalize(str)`

Capitalizes the first letter of a string and lowercases the rest.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The capitalized string (e.g., `"Hello"`).
*   **Throws:**
    *   None.

#### 3. `toCapitalizeAll(str)`

Capitalizes the first letter of every word in a string.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The string with all words capitalized (e.g., `"Hello World"`).
*   **Throws:**
    *   None.

#### 4. `toNormalString(str, previousFormat)`

Converts a formatted string (like `camelCase`, `kebab-case`, or `snake_case`) into a readable "Normal Case" string with spaces.

*   **Arguments:**
    *   `str` (`string`): The input string.
    *   `previousFormat` (`string`, optional): The previous formatting style.
        *   `"camel-case"` (default): e.g., `"helloWorld"` -> `"Hello world"`.
        *   `"kebab-case"`: e.g., `"hello-world"` -> `"Hello world"`.
        *   `"underscored"`: e.g., `"hello_world"` -> `"Hello world"`.
*   **Returns:**
    *   `string`: The normalised string (e.g., `"Hello world"`).
*   **Throws:**
    *   None.

#### 5. `getInitials(str)`

Extracts the initials from a full name or string.

*   **Arguments:**
    *   `str` (`string`): The input string (e.g., `"John Doe"`).
*   **Returns:**
    *   `string` | `null`: The initials in uppercase (e.g., `"JD"`), or `null` if the input is empty or null.
*   **Throws:**
    *   None.

#### 6. `toCamelCase(str, url, initialCap)`

Converts a string into `camelCase` or `PascalCase`.

*   **Arguments:**
    *   `str` (`string`): The input string.
    *   `url` (`boolean`, optional): If `true`, treats hyphens (`-`) as separators instead of spaces.
    *   `initialCap` (`boolean`, optional): If `true`, capitalizes the first letter of the resulting camelCase string (PascalCase).
*   **Returns:**
    *   `string`: The camelCase string (e.g., `"helloWorld"` or `"HelloWorld"`).
*   **Throws:**
    *   None.

#### 7. `parseCsv(data, options)`

Parses CSV text with a dependency-free, spec-accurate state machine (RFC 4180: quoted delimiters, escaped quotes, embedded newlines, CRLF or LF line endings; no phantom trailing empty row).

*   **Arguments:**
    *   `data` (`string`): The CSV text.
    *   `options` (`Object`, optional): `{ delimiter = ",", quote = '"', escape = '"', maxRows = 0 }` (`maxRows` of `0` means unlimited).
*   **Returns:**
    *   `Object`: `{ rows: string[][], truncated: boolean }` — the header row is included if present; `truncated` is `true` when `maxRows` cut the input short.
*   **Throws:**
    *   None.

#### 8. `base64Encode(str, encoding)`

Encodes a string as base64.

*   **Arguments:**
    *   `str` (`string`): The text to encode.
    *   `encoding` (`string`, optional): Source encoding (default `"utf8"`).
*   **Returns:**
    *   `string`: The base64 representation.
*   **Throws:**
    *   None.

#### 9. `base64Decode(str)`

Decodes base64 with **strict** validation: legal alphabet, padding only at the end (≤ 2), and impossible unpadded lengths (`4n + 1`) rejected. Garbage throws instead of coming back mangled (`Buffer.from` would silently ignore all of that).

*   **Arguments:**
    *   `str` (`string`): The base64 text.
*   **Returns:**
    *   `string`: The decoded UTF-8 string.
*   **Throws:**
    *   `Error`: `"Invalid base64 input"` for malformed input.

#### 10. `stripHtml(html)`

Best-effort plain-text extraction from HTML markup. Drops comments and script/style/noscript/template/svg/math content, keeps `<title>`, turns block tags into line breaks, opens `<li>` with `- ` bullets, space-separates table cells, decodes numeric (`&#65;`/`&#x42;`) and ~50 common named entities (unknown entities stay verbatim), and normalizes whitespace. **Regex-based — explicitly NOT an HTML parser** (the zero-dependency rule keeps a real parser out; this closes the raw-HTML gap `fetch-url` opened). A `>` inside an attribute value or otherwise malformed markup extracts imperfectly (documented); never throws. Powers `fetchUrl`'s `extractText` option.

*   **Arguments:**
    *   `html` (`string`): The HTML source (UTF-8). `null`/`undefined` → `""`.
*   **Returns:**
    *   `string`: The extracted plain text.

#### 11. `base64UrlEncode(str, encoding)`

RFC 4648 §5 base64url (alphabet `-_`, no padding — the JWT convention). Input read as UTF-8 (or any named Buffer encoding).

#### 12. `base64UrlDecode(str)`

Strict base64url decode → UTF-8. Standard-base64 `+`/`/` and impossible lengths throw `Error` (`Invalid base64url input`); optional trailing padding accepted.

#### 13. `hexEncode(str)` / 14. `hexDecode(str)`

Base16: UTF-8 → lowercase hex; strict hex → UTF-8 (odd length or non-hex throw `Error` (`Invalid hex input`)).

#### 15. `base32Encode(str, { padding })`

RFC 4648 §6 base32 (`A-Z 2-7`); padding `=` to a multiple of 8 on by default (`f` → `MY======`, `foobar` → `MZXW6YTBOI======`).

#### 16. `base32Decode(str)`

Strict base32 decode: case-insensitive, optional padding; rejects `0/1/8/9` and impossible group sizes 1/3/6 (`Error` `Invalid base32 input`).

#### 17. `extractRegexAll(str, pattern, flags)`

All regex matches as data: `{ matches: [{ match, index, captures?, groups? }], count }` — `g` forced. Invalid pattern → `{ matches: [], count: 0, error }`, never a throw.

---

## URL Utils

This module provides a suite of utility functions for parsing, constructing, and manipulating URLs and query strings. It handles complex nested query parameters, converts between different object notations (dot notation vs. standard objects), and extracts domain information.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-url-utils
```

### API Reference

#### 1. `urlConstructor(urlString)`

Constructs a normalized URL string from a potentially incomplete input. If the protocol is missing, it defaults to `https://`.

*   **Arguments:**
    *   `urlString` (`string`): The URL to construct.
*   **Returns:**
    *   `string`: The normalized URL (e.g., `"https://example.com/path?query=1"`).
*   **Throws:**
    *   None.

#### 2. `objectToQueryString(obj, prefix)`

Converts a JavaScript object into a URL-encoded query string. It supports nested objects and arrays.

*   **Arguments:**
    *   `obj` (`Object`): The object to convert.
    *   `prefix` (`string`, optional): A prefix key for nested objects (used internally for recursion).
*   **Returns:**
    *   `string`: The query string (e.g., `"name=John&user[email]=j@e.com"`).
*   **Throws:**
    *   None.

#### 3. `queryStringToObject(queryString)`

Converts a URL-encoded query string back into a JavaScript object. It handles nested keys (e.g., `user[name]`) and arrays (e.g., `items[]`).

*   **Arguments:**
    *   `queryString` (`string`): The query string to parse (with or without leading `?`).
*   **Returns:**
    *   `Object`: The parsed JavaScript object.
*   **Throws:**
    *   None.

#### 4. `urlToQueryStringObject(urlString, trailingSlash)`

Parses a full URL into a structured object containing the origin, pathname, and parsed query parameters.

*   **Arguments:**
    *   `urlString` (`string`): The full URL to parse.
    *   `trailingSlash` (`boolean`, optional): If `true`, ensures the pathname ends with a slash.
*   **Returns:**
    *   `Object` | `null`: An object containing `queryObject`, `originalUrl`, `origin`, `pathName`, `queryString`, and `urlWithoutQueryString`. Returns `null` if the URL is invalid.
*   **Throws:**
    *   None.

#### 5. `objectToDotNotation(obj, prefix, res)`

Flattens a nested JavaScript object into dot notation keys (e.g., `user.name`).

*   **Arguments:**
    *   `obj` (`Object`): The nested object to flatten.
    *   `prefix` (`string`, optional): The current key prefix (used for recursion).
    *   `res` (`Object`, optional): The accumulator object for the result.
*   **Returns:**
    *   `Object`: The flattened object (e.g., `{ 'user.name': 'John' }`).
*   **Throws:**
    *   None.

#### 6. `dotNotationToObject(dotObj)`

Reconstructs a nested JavaScript object from a flat object with dot notation keys.

*   **Arguments:**
    *   `dotObj` (`Object`): The flat object with dot notation keys.
*   **Returns:**
    *   `Object`: The nested object.
*   **Throws:**
    *   None.

#### 7. `getDomain(url)`

Extracts the domain name from a URL, removing the protocol (`http://`, `https://`) and `www.` prefix.

*   **Arguments:**
    *   `url` (`string`): The URL to process.
*   **Returns:**
    *   `string`: The domain name (e.g., `"example.com"`).
*   **Throws:**
    *   None.

#### 8. `checkSubDomain(mainUrl, subUrl)`

Checks if `subUrl` is a subdomain of `mainUrl`.

*   **Arguments:**
    *   `mainUrl` (`string`): The main domain URL.
    *   `subUrl` (`string`): The subdomain URL to check.
*   **Returns:**
    *   `boolean`: `true` if `subUrl` is a subdomain of `mainUrl`; `false` otherwise.
*   **Throws:**
    *   None.

---

## Hash Utils

Deterministic digests via Node's built-in `crypto` — work an LLM cannot compute (download verification, dedupe, cache keys). The algorithm set is an explicit **allowlist** (`sha256`, `sha512`, `sha1`, `md5`), deliberately *not* `crypto.getHashes()` wholesale, so broken/exotic primitives can't be selected by accident.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-hash-utils
```

### API Reference

#### 1. `hashString(data, algorithm, outputEncoding)`

Hashes a UTF-8 string.

*   **Arguments:**
    *   `data` (`string`): The text to hash.
    *   `algorithm` (`string`, optional): `sha256` (default), `sha512`, `sha1`, or `md5`.
    *   `outputEncoding` (`string`, optional): `hex` (default) or `base64`.
*   **Returns:**
    *   `string`: The digest in the requested encoding (e.g., SHA-256 of `"abc"` → `"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"`).
*   **Throws:**
    *   `Error`: For an algorithm outside the allowlist, or an encoding other than `hex`/`base64`.

#### 2. `hashFile(filePath, algorithm, outputEncoding)`

Hashes a file by **streaming** it (the file is never loaded into memory whole).

*   **Arguments:**
    *   `filePath` (`string`): The file to hash — needs "read".
    *   `algorithm` (`string`, optional): As in `hashString`.
    *   `outputEncoding` (`string`, optional): As in `hashString`.
*   **Returns:**
    *   `Promise<string>`: The digest.
*   **Throws:**
    *   `Error`: `Denied Access Error` without "read" permission, or an `fs` error reading the file.

---

## Network Utils

Extends the library's permission thesis to the network: `fetchUrl` is a zero-dependency (global `fetch`) HTTP client behind a **fail-closed host allowlist** with SSRF controls. Configure at factory time (`getUtilities({ networkAllowedHosts: [...] })`) or, for the MCP server, via `--allowed-hosts` / config `networkAllowedHosts` / `MNM_ALLOWED_HOSTS`. **With no grants, every request is denied.**

Allowlist entry grammar: `example.com` (exact, any port), `*.example.com` (domain + subdomains), `example.com:8443` (pinned port), `127.0.0.1` / `[::1]:8080` (IP literals), `localhost` (loopback alias for local testing).

Enforced **per hop** (redirects are followed manually and re-validated): http(s) scheme only; GET/HEAD only; the hostname's *resolved addresses* must be public — loopback, RFC1918, CGNAT, link-local, multicast, reserved — unless the matching allowlist entry is an IP literal or `localhost`; body streamed with a hard `maxBytes` cap; `timeoutMs` and `maxRedirects` bounded.

> **Known limitation (documented honestly):** a DNS-rebinding server can answer the pre-flight lookup with a public IP and the request's own resolution with a private one (TOCTOU). The pre-resolution check narrows the window but does not close it — only allow hosts you trust.

### Testing the Module

```bash
npm run test-network-utils
```

### API Reference

#### 1. `fetchUrl({ url, method, headers, timeoutMs, maxBytes, maxRedirects, extractText })`

*   **Arguments:**
    *   `url` (`string`): The URL to fetch (http/https only).
    *   `method` (`string`, optional): `GET` (default) or `HEAD`.
    *   `headers` (`Object`, optional): Extra request headers.
    *   `timeoutMs` (`number`, optional): Default `15000`.
    *   `maxBytes` (`number`, optional): Response body cap, default `5,000,000`.
    *   `maxRedirects` (`number`, optional): Default `5` (each hop re-gated).
    *   `extractText` (`boolean`, optional): Default `false`. For `text/html` / `application/xhtml+xml` responses, replaces `body` with `stripHtml`'s extracted plain text (`extracted: true`); non-HTML text bodies are returned as-is with `extracted: false` and a `message`.
*   **Returns:**
    *   `Promise<Object>`: `{ ok, status, statusText, headers, contentType, binary, body, bytes, truncated, finalUrl, message?, extracted? }` — text responses fill `body` (with `truncated: true` when the cap cut it); binary content types return `binary: true, body: null, bytes: 0` (metadata only — bytes are not piped through the response).
*   **Throws:**
    *   `Error`: `Denied Access Error …` for no-config, scheme violations, non-allowlisted hosts, private/resolved-internal addresses, and redirect-chain overflow; other fetch/DNS failures surface as errors too.

---

## Git Utils

Read-only git repository visibility **without the write vectors**. `runSystemCommand` keeps `git` banned; this is a separate, deliberately narrower execution path: `spawn("git", [...forcedFlags, subcommand, ...args])` with **no shell**, so there is no metacharacter surface by construction.

Hardening, all enforced inside the module:

*   **Subcommand allowlist:** `status`, `log`, `diff`, `show`, `blame`, `ls-files`, `rev-parse`, `describe` — everything else rejected.
*   **Forced global flags:** `--no-pager -c core.pager=cat -c protocol.ext.allow=never` (injected before the subcommand).
*   **Argument blacklist:** `-c`, `-C`, `--git-dir`, `--work-tree`, `--namespace`, `--super-prefix`, `--config*`, `--output*`, `--exec-path`, `--paginate`, … — including value-attached forms (`--output=evil.txt`).
*   **Environment rebuilt from scratch:** `PATH` plus `GIT_CONFIG_GLOBAL` → null device, `GIT_CONFIG_NOSYSTEM=1`, and hardening vars; every ambient `GIT_*` variable (incl. `GIT_ALTERNATE_OBJECT_DIRECTORIES`, `GIT_DIR`) is stripped, so no user/system gitconfig or env injection can reach the child.
*   **Output byte cap + timeout** that kills the child process.

### Testing the Module

```bash
npm run test-git-utils
```

### API Reference

#### 1. `gitReadOnly(cwd, subcommand, args, options)`

*   **Arguments:**
    *   `cwd` (`string`): Repository directory — needs "read".
    *   `subcommand` (`string`): One of the allowlisted read-only subcommands.
    *   `args` (`string[]`, optional): Additional arguments (blacklisted forms rejected).
    *   `options` (`Object`, optional): `{ timeoutMs }`.
*   **Returns:**
    *   `Promise<Object>`: `{ statusOk, exitCode, message, stdout, stderr, truncated }` — every blocked vector (bad subcommand, banned argument, unauthorized directory) **resolves** `statusOk: false` with the reason, mirroring `runSystemCommand`'s shape. (Over MCP the `subcommand` is additionally constrained by a `z.enum`, so blocked verbs are rejected at the schema layer before the handler runs.)
*   **Throws:**
    *   None.

---

## Stats Utils

Deterministic statistics — **zero-dependency**, pure functions, no world access. This is the "an LLM mis-sums / mis-percentiles / mis-regresses" surface. Conventions are pinned: numeric strings are coerced; `null`/`undefined`/empty-string/boolean/non-numeric entries are dropped before computing; empty input yields `null`/`[]` (never a throw or a leaked `NaN`); median/percentile use R-7 linear interpolation; variance/stdDev are population by default (`{ sample: true }` → n-1). Full detail in [`docs/stats-utils.md`](docs/stats-utils.md).

### Testing the Module

```bash
npm run test-stats-utils
```

### API Reference

#### 1. `statistics(values, options)`

*   **Arguments:** `values` (`Array<number|string>`), `options` (`{ sample }`, optional).
*   **Returns:** `{ count, min, max, mean, median, mode, variance, stdDev, sample }` (`mode` is the most-frequent value(s); `[]` when all values appear once).

#### 2. `percentile(values, p)`

*   **Returns:** the `p` (0–100) percentile via linear interpolation, or `null` when empty.

#### 3. `linearRegression(data)`

*   **Arguments:** `data` — `[[x,y],…]`, `[{x,y},…]`, or plain y-values (x = index).
*   **Returns:** `{ n, slope, intercept, r2 }` (fit fields `null` when undefined).

#### 4. `movingAverage(values, options)`

*   **Arguments:** `options` = `{ window = 3, align = "trailing" | "centered" }`.
*   **Returns:** array (input length); edge windows / non-numeric-in-window are `null`.

#### 5. `shannonEntropy(str)`

*   **Returns:** bits per symbol (`"aaaa"` → 0, `"ab"` → 1, `"abcd"` → 2).

#### 6. `histogramBins(values, options)`

*   **Arguments:** `options` = `{ binCount }` (default `ceil(sqrt(n))`).
*   **Returns:** `{ bins: [{ lower, upper, count }], edges, width, count }`.

#### 7. `bucketTimeSeries(items, options)`

*   **Arguments:** `options` = `{ time = "timestamp", value?, bucketMs = 86400000 }` (field names / fns; `value` omitted → each item counts 1).
*   **Returns:** `{ buckets: [{ bucketStart, bucketEnd, count, sum }], bucketMs, skipped }` ascending.

---

## Data Utils

Deterministic, **zero-dependency**, pure bulk-data shaping — the relational/grouping middle an LLM miscounts at scale. `key`/`predicate` take a field-name string (MCP-friendly) or a function (library use); non-array inputs are treated as empty. None mutate their input. Full detail in [`docs/data-utils.md`](docs/data-utils.md).

### Testing the Module

```bash
npm run test-data-utils
```

### API Reference

*   **`groupBy(arr, key)`** → `{ [keyValue]: [items…] }` (insertion order).
*   **`countBy(arr, key)`** → `{ [keyValue]: count }`.
*   **`aggregate(arr, { by, metrics })`** — `metrics: [{ name, field?, op ∈ sum|avg|min|max|count }]`; one row per group.
*   **`join(left, right, on, { type = 'inner' })`** — `on` field or `[leftKey, rightKey]`; `"left"` keeps unmatched left rows.
*   **`uniqueBy(arr, key)`** — first occurrence, order preserved.
*   **`partition(arr, predicate)`** → `[truthy[], falsy[]]`.
*   **`chunk(arr, size)`** — arrays of ≤ `size` (≥1).
*   **`flatten(arr, depth = Infinity)`** — like `Array.flat`.
*   **`pick(obj, keys)`** / **`omit(obj, keys)`** / **`renameKeys(obj, mapping)`**.
*   **`compact(value, { dropEmpty = false })`** — recursively prune null/undefined (and `""`/`[]`/`{}` with `dropEmpty`).

---

## Semver Utils

Zero-dependency **semantic versioning** — semver.org v2.0.0 grammar with node-semver range semantics. Range matching and prerelease precedence is a top silent-error zone; these functions compute it deterministically. Pure, **never throws** — every function returns a `{ statusOk, … }` envelope; a malformed version *or range* yields `statusOk:false` (fail-closed, never a silent `satisfied:false`). Optional single `v`/`=` prefix; build metadata ignored for precedence; prereleases satisfy a range only via a same-`major.minor.patch`-tuple prerelease comparator. Full detail in [`docs/semver-utils.md`](docs/semver-utils.md).

### Testing the Module

```bash
npm run test-semver-utils
```

### API Reference

*   **`parseVersion(input)`** → `{ statusOk, version, raw, major, minor, patch, prerelease, build }`.
*   **`compareVersions(a, b)`** → `{ statusOk, result: -1|0|1 }` — canonical §11 precedence (`-alpha < -alpha.1 < -beta < release`; build ignored).
*   **`satisfiesRange(version, range)`** → `{ statusOk, satisfied }` — `^ ~ > >= < <= =`, x-ranges, AND-by-space, `||`, hyphen `A - B`.
*   **`coerceVersion(input)`** → `{ statusOk, version }` — first version-shaped substring, zero-padded (`"v2"` → `2.0.0`).
*   **`incrementVersion(version, release, opts)`** → `{ statusOk, version }` — node-semver inc (`major|minor|patch|premajor|preminor|prepatch|prerelease` + optional identifier; bare string or `{ identifier }`).

---

## Number Utils

Zero-dependency **locale-aware number formatting/parsing** on core `Intl.NumberFormat`. Intl separator/currency/percent rules are a model error zone; these compute them deterministically. Pure, **never throws** — `{ statusOk, … }` envelopes, same contract as Semver. Full detail in [`docs/number-utils.md`](docs/number-utils.md).

### Testing the Module

```bash
npm run test-number-utils
```

### API Reference

*   **`formatNumber(value, options)`** → `{ statusOk, formatted, number, locale }` — `style` `decimal|percent|currency|unit`, `notation` (incl. `compact`), sign/grouping/fraction-digit control; bad value/options → `statusOk:false`.
*   **`parseNumber(value, { locale })`** → `{ statusOk, number, locale }` — inverse of the decimal style: strips the locale group separator, maps its decimal separator, accepts sign/scientific/U+2212; percent/currency text and non-ASCII digits are **rejected**, never misread.

---

## Table Utils

Zero-dependency **table writers** — the exact inverse of `parseCsv`. Pure string builders; non-array input → `""`. Full detail in [`docs/table-utils.md`](docs/table-utils.md).

### Testing the Module

```bash
npm run test-table-utils
```

### API Reference

*   **`toCsv(rows, { columns, delimiter, quote, escape, header, lineEnding })`** → CSV string — quotes only when needed, doubles internal quotes; `parseCsv(toCsv(rows, o), o)` round-trips. Object rows use first-seen key order (or explicit `columns`).
*   **`toMarkdownTable(rows, { columns, header })`** → GFM pipe table (pipes escaped, cell newlines → `<br>`).
*   **`formatTable(rows, { columns, header, padding, maxWidth })`** → plain monospace-aligned table; `maxWidth` clips with `…`.

---

## Color Utils

Zero-dependency **color conversion + WCAG contrast** — exact luminance math and threshold boundaries, not reliably computable unaided. **Never throws** — `{ statusOk, … }` envelopes. Full detail in [`docs/color-utils.md`](docs/color-utils.md).

### Testing the Module

```bash
npm run test-color-utils
```

### API Reference

*   **`colorConvert(color)`** → `{ statusOk, rgb, hsl, hex, css }` — parses hex (3/4/6/8-digit), `rgb()`/`rgba()`, `hsl()`/`hsla()` (comma or space syntax, % channels); alpha appended to `hex` only when `a < 1`; channels clamp; named colors not parsed.
*   **`contrastRatio(fg, bg)`** → `{ statusOk, ratio, luminance, wcag }` — WCAG 2.x ratio (2 dp) + AA/AAA normal/large pass flags. Known: black/white = 21; `#767676` on white = 4.54.

---

## JWT Utils

Zero-dependency **decode-only** JWT inspection. Deliberately **no signature verification, no secrets** — a decoded payload is untrusted data and every success result says `unverified: true`. **Never throws** — `statusOk:false` on any malformation. Full detail in [`docs/jwt-utils.md`](docs/jwt-utils.md).

### Testing the Module

```bash
npm run test-jwt-utils
```

### API Reference

*   **`decodeJwt(token)`** → `{ statusOk: true, unverified: true, header, payload, signature, claimsFormatted, expired? }` — strict base64url + JSON decode of header/payload (both must be objects); `iat`/`exp`/`nbf` formatted as UTC ISO; `expired` present when `exp` is numeric. Wrong part counts, non-base64url, non-object segments → `statusOk:false`.

---

## Testing

Each module has its own test suite. You can test for specific modules using the scripts defined in `package.json`.


### Run Specific Module Tests
```bash
npm run test-date
npm run test-cron-utils
npm run test-file-system
npm run test-general-utils
npm run test-json-utils
npm run test-node-utils
npm run test-objects-array-utils
npm run test-string-utils
npm run test-url-utils
npm run test-hash-utils
npm run test-git-utils
npm run test-network-utils
npm run test-stats-utils
npm run test-data-utils
npm run test-semver-utils
npm run test-number-utils
npm run test-table-utils
npm run test-color-utils
npm run test-jwt-utils
```

---


## MCP Server Integration

The `mnm-node-utilities` package is designed to be dropped directly into any Model Context Protocol (MCP) server. Every utility function is wrapped with standardized Zod schemas, input/output validation, and built-in permission checks, allowing AI agents to interact with your filesystem, date logic, and data structures safely and predictably.

### How to Integrate

1. **Initialize Utilities**: Import `getUtils` and configure it with your `userAllowedPaths` to enforce security boundaries.
2. **Generate Base Tools**: Pass `z` (from Zod) and your `utils` instance to `getMcpTools()` to create the full tool dictionary.
3. **Patch Callback Capabilities**: Call `initializeCallbackRegistry(utils, tools, z)`. This injects 5 management tools (`register-callback`, `list-callbacks`, `get-callback-status`, `remove-callback`, `clear-callback-registry`) and upgrades `moderator`, `debounce`, and `waitForCondition` to use registered callback IDs instead of raw functions.
4. **Register with MCP Server**: Loop through the tools object and register each one, automatically skipping any tools marked with `isSync: true` to prevent event loop blocking.

### Example Usage

Here’s a complete example of how to set up and run an MCP server using these utilities:

```javascript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import fs from "fs";
import path from "path";
import { z } from "zod";
import getUtils, { getMcpTools, initializeCallbackRegistry } from "mnm-node-utilities";
import config from "./config.js";

const utils = getUtils({ userAllowedPaths: config.userAllowedPaths });

const tools = getMcpTools(z, utils);

initializeCallbackRegistry(utils, tools, z);

async function createAndRunMcpServer(tools, key) {
	// Create MCP server
	const server = new McpServer({
		name: key,
		version: "1.0.0",
	});
	
	for(let key in tools) {
		let tool = tools[key]
		
		if(tool.isSync) {
			continue;
		}
		
		let { urlName, title, description, inputSchema, handler } = tool;

		server.registerTool(urlName, {
			title, 
			description, 
			inputSchema,
		}, handler);
	}

	// Start the server
	async function main() {
		const transport = new StdioServerTransport();
		await server.connect(transport);
		console.log(`MCP Server (stdio) running with mnm-node-utilities ${key}`);
	}

	await main().catch((error) => {
		console.error("Fatal error:", error);
		process.exit(1);
	});
}

createAndRunMcpServer(tools, "mnm-node-utilities");
```

### Standalone MCP Server (`mcp/`)

Prefer to run this library directly as an MCP server instead of mounting it in
your own host? A self-contained stdio server lives in
[`mcp/`](mcp/README.md) — with all MCP-specific dependencies
(`@modelcontextprotocol/sdk`, `zod`) scoped to that folder so this package
stays dependency-free:

```bash
cd mcp && npm install
node server.js --allowed-paths '[{"path":"F:/data/workspace","permissions":"rwd"}]'
```

See [`mcp/README.md`](mcp/README.md) for configuration formats — the allowed
paths can be passed inline (`--allowed-paths` / `MNM_ALLOWED_PATHS`) or via a
JSON config file (`--config <path>` / `MNM_CONFIG`), and network grants for
`fetch-url` via `--allowed-hosts` / config `networkAllowedHosts` /
`MNM_ALLOWED_HOSTS` — the toolset selector (`--toolset primary|all|<json-file>`
/ `MNM_TOOLSET`, defaulting to a curated **53**-tool agent set instead of the
full **165** to keep MCP client context small — see
[`mcp/TOOLS.md`](mcp/TOOLS.md) for the tool-by-tool reference), and the
**fail-closed boot** rule: without an explicit path grant the server refuses
to start (the old warn-and-serve auto-safe-paths fallback is opt-in via
`--allow-auto-paths` / `MNM_ALLOW_AUTO_PATHS=1`, since it grants FULL `rwdx`
to auto-detected locations). Transport is selectable: **stdio** (default) or the
MCP **Streamable HTTP** transport (`--transport streamable-http`, loopback by
default) with **fail-closed bearer auth** — a `--bearer-token`/`MNM_BEARER_TOKEN`
is required and there is no unauthenticated HTTP mode. Container/systemd
deployment posture — with the honest framing that OS-level isolation, not the
permission model, is the real security boundary — is in
[`mcp/DEPLOYMENT.md`](mcp/DEPLOYMENT.md). The full
tool-descriptor catalog (169 descriptors) lives at
[`mcp/tools/secondary-all-tools.js`](mcp/tools/secondary-all-tools.js);
`index.js` still exports `getMcpTools` from there, so the integration code
above is unchanged.

### Key Integration Features
- **Zero-Config Validation**: Every tool includes `inputSchema` and `outputSchema` compliant with the MCP spec.
- **Callback-Ready**: Async-heavy utilities (`moderator`, `debounce`, `waitForCondition`) accept `callbackId`/`fnId` strings, keeping your server stateless and secure.
- **Auto-Filtered Sync Tools**: The `isSync` flag is respected during registration, preventing synchronous operations from blocking the MCP transport.
- **Permission Enforcement**: All file and directory tools automatically validate against your `userAllowedPaths` before executing.
- **Registry Lifecycle Management**: Built-in tools to register, inspect, remove, and clear callbacks without leaving the MCP session.

---

## License

MIT License

Copyright (c) 2024 Michael Norward Miranda

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
