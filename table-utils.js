/**
 * table-utils.js — zero-dep table writers, the INVERSE of
 * `string-utils.parseCsv` (mission #11, 2026-12-18): `toCsv`,
 * `toMarkdownTable`, `formatTable`.
 *
 * Accepts arrays of objects (column order = first-seen key order, or an
 * explicit `columns` list) and arrays of arrays. Pure string builders:
 * never throw; non-array input yields "". Cell values: null/undefined → "",
 * primitives → String(), objects/arrays → JSON.stringify (documented).
 */
export default function getTableUtils() {

    const cellText = (v) => {
        if (v === null || v === undefined) return "";
        if (typeof v === "object") return JSON.stringify(v);
        return String(v);
    };

    // Resolve the column order for object rows (explicit wins; else the
    // union of object-row keys in first-seen order).
    const resolveColumns = (rows, columns) => {
        if (Array.isArray(columns)) return columns;
        const seen = [];
        for (const row of rows) {
            if (row && typeof row === "object" && !Array.isArray(row)) {
                for (const key of Object.keys(row)) {
                    if (!seen.includes(key)) seen.push(key);
                }
            }
        }
        return seen;
    };

    // Object row → value list aligned to `columns` (missing keys → "").
    const rowValues = (row, columns) => {
        if (Array.isArray(row)) return row.map(cellText);
        if (row && typeof row === "object") return columns.map((c) => cellText(row[c]));
        return [cellText(row)];
    };

    /**
     * rows → RFC-4180-flavored CSV string (parseCsv's exact inverse: fields
     * containing the delimiter, a quote, or a newline are quoted; internal
     * quotes doubled when escape === quote; with a custom `escape` char the
     * parseCsv escape sequence `escape+quote` is produced).
     * Options: columns, delimiter, quote, escape, header (default true —
     * header only emitted when a column list is resolved), lineEnding
     * (default "\n"; "\r\n" for spreadsheet-strict). No trailing newline.
     */
    function toCsv(rows, { columns = null, delimiter = ",", quote = '"', escape = '"', header = true, lineEnding = "\n" } = {}) {
        if (!Array.isArray(rows)) return "";
        const cols = resolveColumns(rows, columns);

        const needsQuote = (s) => s.includes(delimiter) || s.includes(quote) || s.includes("\n") || s.includes("\r");
        const quoteField = (s) => {
            if (!needsQuote(s)) return s;
            if (escape === quote) {
                return quote + s.split(quote).join(quote + quote) + quote;
            }
            let out = "";
            for (const ch of s) {
                out += (ch === escape || ch === quote || ch === delimiter) ? escape + ch : ch;
            }
            return quote + out + quote;
        };

        const lines = [];
        if (header && cols.length > 0 && rows.some((r) => r && typeof r === "object" && !Array.isArray(r))) {
            lines.push(cols.map(quoteField).join(delimiter));
        }
        for (const row of rows) {
            lines.push(rowValues(row, cols).map(quoteField).join(delimiter));
        }
        return lines.join(lineEnding);
    }

    /**
     * rows → GitHub-flavored-Markdown pipe table. Pipes are escaped (`\|`),
     * newlines inside cells become `<br>`. Empty input → "".
     */
    function toMarkdownTable(rows, { columns = null, header = true } = {}) {
        if (!Array.isArray(rows) || rows.length === 0) return "";
        const cols = resolveColumns(rows, columns);
        const mdCell = (v) => cellText(v).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");

        const lines = [];
        if (header && cols.length > 0) {
            lines.push(`| ${cols.map(mdCell).join(" | ")} |`);
            lines.push(`| ${cols.map(() => "---").join(" | ")} |`);
        }
        for (const row of rows) {
            lines.push(`| ${rowValues(row, cols).map(mdCell).join(" | ")} |`);
        }
        return lines.join("\n");
    }

    /**
     * rows → plain-text aligned table (monospace), for terminal/log output.
     * Left-aligned columns padded to the widest cell; `maxWidth` (0 = off)
     * clips cells with a trailing "…". Newlines in cells become spaces.
     * `header` prints the column row plus a dashed separator when columns
     * are known.
     */
    function formatTable(rows, { columns = null, header = true, padding = 1, maxWidth = 0 } = {}) {
        if (!Array.isArray(rows) || rows.length === 0) return "";
        const cols = resolveColumns(rows, columns);
        const gap = " ".repeat(Math.max(0, padding | 0));

        const flat = (v) => cellText(v).replace(/\s*\r?\n\s*/g, " ");
        const clip = (s) => (maxWidth > 0 && s.length > maxWidth ? `${s.slice(0, Math.max(0, maxWidth - 1))}…` : s);

        const bodyRows = rows.map((row) => rowValues(row, cols).map((s) => clip(flat(s))));
        const widthCount = bodyRows.reduce((m, r) => Math.max(m, r.length), cols.length);
        const widths = [];
        for (let c = 0; c < widthCount; c += 1) {
            let w = 0;
            if (header && cols[c] !== undefined) w = clip(flat(cols[c])).length;
            for (const r of bodyRows) w = Math.max(w, r[c] === undefined ? 0 : r[c].length);
            widths.push(w);
        }
        const pad = (s, c) => s + " ".repeat(Math.max(0, widths[c] - s.length));

        const lines = [];
        if (header && cols.length > 0) {
            lines.push(cols.map((c, i) => pad(clip(flat(c)), i)).join(gap).trimEnd());
            lines.push(widths.map((w) => "-".repeat(w)).join(gap));
        }
        for (const r of bodyRows) {
            lines.push(r.map((s, i) => pad(s, i)).join(gap).trimEnd());
        }
        return lines.join("\n");
    }

    return {
        toCsv,
        toMarkdownTable,
        formatTable
    };
}
