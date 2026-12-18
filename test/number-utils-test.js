import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({ userAllowedPaths: [] });
const { formatNumber, parseNumber } = utils;

function assertEqual(actual, expected, msg = "") {
    if (actual !== expected) throw new Error(`${msg ? msg + ": " : ""}expected ${JSON.stringify(expected)} got ${JSON.stringify(actual)}`);
}
function assertOk(res, msg = "") {
    if (!res || res.statusOk !== true) throw new Error(`${msg}: ${JSON.stringify(res)}`);
}
function assertFail(res, msg = "") {
    if (!res || res.statusOk !== false || typeof res.message !== "string") throw new Error(`${msg}: ${JSON.stringify(res)}`);
}
// Intl currency spacing varies (NBSP vs space) across ICU versions — normalize.
const norm = (s) => s.replace(/[\u00a0\u202f\u2007\u2009]/g, " ");

runner.describe('Number: formatNumber', () => {
    runner.it('decimal en-US thousands + fraction', () => {
        const r = formatNumber(1234.567);
        assertOk(r);
        assertEqual(r.formatted, "1,234.567");
    });
    runner.it('de-DE swaps group/decimal separators', () => {
        assertEqual(formatNumber(1234.567, { locale: "de-DE" }).formatted, "1.234,567");
    });
    runner.it('percent style with fraction control', () => {
        assertEqual(formatNumber(0.256, { style: "percent", maximumFractionDigits: 1 }).formatted, "25.6%");
    });
    runner.it('currency EUR de-DE', () => {
        assertEqual(norm(formatNumber(1234.5, { style: "currency", currency: "EUR", locale: "de-DE" }).formatted), "1.234,50 €");
    });
    runner.it('compact notation', () => {
        assertEqual(formatNumber(15000, { notation: "compact" }).formatted, "15K");
    });
    runner.it('coerces numeric strings, keeps value', () => {
        const r = formatNumber("42.5");
        assertOk(r);
        assertEqual(r.number, 42.5);
    });
    runner.it('rejects NaN/boolean/empty/null without throwing', () => {
        assertFail(formatNumber(NaN));
        assertFail(formatNumber(true));
        assertFail(formatNumber(""));
        assertFail(formatNumber(null));
    });
    runner.it('invalid locale/options → statusOk:false (never throws)', () => {
        assertFail(formatNumber(1, { locale: "x-INVALID" }));
        assertFail(formatNumber(1, { style: "nonsense" }));
    });
});

runner.describe('Number: parseNumber', () => {
    runner.it('en-US grouped decimal', () => {
        const r = parseNumber("1,234.56");
        assertOk(r);
        assertEqual(r.number, 1234.56);
    });
    runner.it('de-DE inverted separators', () => {
        assertEqual(parseNumber("1.234,56", { locale: "de-DE" }).number, 1234.56);
    });
    runner.it('sign, scientific, leading-dot forms', () => {
        assertEqual(parseNumber("-42.5").number, -42.5);
        assertEqual(parseNumber("+1e3").number, 1000);
        assertEqual(parseNumber(".5").number, 0.5);
    });
    runner.it('U+2212 minus sign accepted', () => {
        assertEqual(parseNumber("\u22127").number, -7);
    });
    runner.it('number input passes through', () => {
        assertEqual(parseNumber(12.25).number, 12.25);
    });
    runner.it('rejects percent/currency text, garbage, empty, non-ASCII digits', () => {
        assertFail(parseNumber("25%"));
        assertFail(parseNumber("$10"));
        assertFail(parseNumber("abc"));
        assertFail(parseNumber(""));
        assertFail(parseNumber("١٢٣"));
    });
    runner.it('invalid locale → statusOk:false, never throws', () => {
        assertFail(parseNumber("1", { locale: "x-INVALID" }));
    });
});

runner.end();
