/**
 * number-utils.js — locale-aware number formatting/parsing via the core
 * `Intl.NumberFormat` (mission #11, 2026-12-18). Zero dependencies.
 *
 * Contract (shared with the newest modules — semver/date): never throws;
 * every result is a `{ statusOk, … }` envelope. Invalid values/options are
 * `statusOk:false` with a `message`, never a silent wrong answer.
 */
export default function getNumberUtils() {

    /**
     * Format a finite number with Intl rules.
     * Options pass through to Intl.NumberFormat: locale, style
     * (decimal|percent|currency|unit), currency, currencyDisplay, unit,
     * unitDisplay, notation, compactDisplay, signDisplay, useGrouping,
     * minimumIntegerDigits, minimumFractionDigits, maximumFractionDigits.
     * Numeric strings are coerced; booleans/null are rejected.
     */
    function formatNumber(value, { locale = "en-US", ...rest } = {}) {
        const num = typeof value === "number" ? value : (typeof value === "string" && value.trim() !== "" ? Number(value) : NaN);
        if (!Number.isFinite(num)) {
            return { statusOk: false, message: "value must be a finite number or numeric string" };
        }
        try {
            const formatted = new Intl.NumberFormat(locale, rest).format(num);
            return { statusOk: true, formatted, number: num, locale };
        } catch (err) {
            return { statusOk: false, message: `Intl.NumberFormat rejected the options: ${err.message}` };
        }
    }

    // Derive a locale's group/decimal separators from a known number.
    function separatorsFor(locale) {
        const parts = new Intl.NumberFormat(locale).formatToParts(1234567.891);
        const group = parts.find((p) => p.type === "group")?.value ?? "";
        const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
        return { group, decimal };
    }

    /**
     * Parse a locale-formatted plain number string (the inverse of
     * formatNumber's decimal style): strips the locale's group separator,
     * maps its decimal separator to ".", accepts an ASCII sign and
     * scientific notation. U+2212 MINUS SIGN and the NBSP/thin-space group
     * separators locales actually emit are handled. Percent/currency text is
     * NOT parsed (styles are formatting-only). Digits are ASCII-only —
     * non-ASCII digit systems are rejected, never misread.
     */
    function parseNumber(value, { locale = "en-US" } = {}) {
        if (typeof value === "number") {
            return Number.isFinite(value)
                ? { statusOk: true, number: value, locale }
                : { statusOk: false, message: "number must be finite" };
        }
        if (typeof value !== "string" || value.trim() === "") {
            return { statusOk: false, message: "value must be a non-empty string or number" };
        }
        let sep;
        try {
            sep = separatorsFor(locale);
        } catch (err) {
            return { statusOk: false, message: `Invalid locale: ${err.message}` };
        }
        let text = value.trim().replace(/\u2212/g, "-").replace(/[\u00a0\u2007\u202f\u2009\u202f]/g, (ch) => sep.group || ch);
        if (sep.group) {
            text = text.split(sep.group).join("");
        }
        if (sep.decimal && sep.decimal !== ".") {
            text = text.split(sep.decimal).join(".");
        }
        if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(text)) {
            return { statusOk: false, message: `"${value}" is not a plain number in locale "${locale}" (percent/currency/non-ASCII digits are not parsed)` };
        }
        const num = Number(text);
        if (!Number.isFinite(num)) {
            return { statusOk: false, message: `parsed value "${text}" is not finite` };
        }
        return { statusOk: true, number: num, locale };
    }

    return {
        formatNumber,
        parseNumber
    };
}
