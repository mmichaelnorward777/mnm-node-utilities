# Table Utils (`table-utils.js`)

Table writers — the **inverse** of `string-utils.parseCsv` — **zero
dependencies**, pure string builders, never throw. Accept arrays of objects
(column order = first-seen key order across object rows, or an explicit
`columns` list) and arrays of arrays (rows are used verbatim). Cell values:
`null`/`undefined` → `""`, primitives → `String()`, objects/arrays →
`JSON.stringify` (documented, not silent). Non-array input → `""`.
`getUtilities()` exposes all three; the MCP server registers them under
group `table-utillities` (`to-csv` is primary — quoting/escaping is exactly
where models mangle CSV).

## API

### 1. `toCsv(rows, { columns, delimiter = ",", quote = '"', escape = '"', header = true, lineEnding = "\n" }?)`
RFC-4180-flavored CSV: a field is quoted **only when it contains the
delimiter, a quote, or a newline**; internal quotes are doubled when
`escape === quote`. With a custom `escape` char, quoted fields use the
`escape+quote` / `escape+escape` sequences that `parseCsv` consumes — so
`parseCsv(toCsv(rows, opts), opts)` round-trips. Header row is emitted only
when there are object rows and columns resolve. No trailing newline.

### 2. `toMarkdownTable(rows, { columns, header = true }?)`
GitHub-flavored-Markdown pipe table: header + `---` separator + body.
`|` inside cells is escaped (`\|`), cell newlines become `<br>`.

### 3. `formatTable(rows, { columns, header = true, padding = 1, maxWidth = 0 }?)`
Plain monospace-aligned table for terminal/log output: left-aligned columns
padded to the widest cell, dashed header rule, `maxWidth` (0 = off) clips
cells with a trailing `…` (the ellipsis counts toward `maxWidth`). Cell
newlines collapse to spaces.

Round-trip guarantee (tested): `parseCsv(toCsv(rows))` returns the rows back
(with the header row included when present), `truncated:false`.
