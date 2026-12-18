import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({ userAllowedPaths: [] });
const { toCsv, toMarkdownTable, formatTable, parseCsv } = utils;

function assertEqual(actual, expected, msg = "") {
    if (actual !== expected) throw new Error(`${msg ? msg + ": " : ""}expected ${JSON.stringify(expected)} got ${JSON.stringify(actual)}`);
}

const OBJ_ROWS = [
    { a: "x,y", b: 'has "quote"' },
    { a: "multi\nline", b: "" }
];

runner.describe('Table: toCsv', () => {
    runner.it('object rows → header + rows, quote only when needed', () => {
        assertEqual(toCsv([{ a: 1, b: 2 }, { a: 3, b: 4 }]), "a,b\n1,2\n3,4");
    });
    runner.it('quotes delimiter/quote/newline; doubles internal quotes (RFC)', () => {
        assertEqual(toCsv(OBJ_ROWS), 'a,b\n"x,y","has ""quote"""\n"multi\nline",');
    });
    runner.it('round-trips through parseCsv (exact inverse)', () => {
        const back = parseCsv(toCsv(OBJ_ROWS));
        assertEqual(JSON.stringify(back.rows), JSON.stringify([["a", "b"], ["x,y", 'has "quote"'], ["multi\nline", ""]]));
        assertEqual(back.truncated, false);
    });
    runner.it('round-trips with custom delimiter + escape', () => {
        const back = parseCsv(toCsv(OBJ_ROWS, { delimiter: ";", escape: "\\" }), { delimiter: ";", escape: "\\" });
        assertEqual(JSON.stringify(back.rows[1]), JSON.stringify(["x,y", 'has "quote"']));
    });
    runner.it('union of keys across rows (missing → empty), explicit columns override', () => {
        assertEqual(toCsv([{ a: 1 }, { a: 2, b: 3 }]), "a,b\n1,\n2,3");
        assertEqual(toCsv([{ a: 1, b: 2 }], { columns: ["b"] }), "b\n2");
    });
    runner.it('array rows + CRLF line endings + header:false', () => {
        assertEqual(toCsv([["h1", "h2"], ["v1", "v2"]], { lineEnding: "\r\n" }), "h1,h2\r\nv1,v2");
        assertEqual(toCsv([["v1", "v2"]], { header: false }), "v1,v2");
    });
    runner.it('null/undefined → empty cell; objects JSON-stringified', () => {
        assertEqual(toCsv([{ a: null, b: { x: 1 } }]), 'a,b\n,"{""x"":1}"');
    });
    runner.it('non-array input → ""', () => {
        assertEqual(toCsv(null), "");
        assertEqual(toCsv("x"), "");
    });
});

runner.describe('Table: toMarkdownTable', () => {
    runner.it('GFM header + separator + body', () => {
        assertEqual(toMarkdownTable([{ a: 1, b: 2 }]), "| a | b |\n| --- | --- |\n| 1 | 2 |");
    });
    runner.it('escapes pipes, newlines become <br>', () => {
        assertEqual(toMarkdownTable(OBJ_ROWS), '| a | b |\n| --- | --- |\n| x,y | has "quote" |\n| multi<br>line |  |');
    });
    runner.it('empty/non-array → ""', () => {
        assertEqual(toMarkdownTable([]), "");
        assertEqual(toMarkdownTable(42), "");
    });
});

runner.describe('Table: formatTable', () => {
    runner.it('left-aligned columns padded to width, dashed header rule', () => {
        assertEqual(formatTable([{ name: "ann", n: 5 }, { name: "bob", n: 12345 }]),
            "name n\n---- -----\nann  5\nbob  12345");
    });
    runner.it('maxWidth clips with ellipsis', () => {
        const out = formatTable([{ t: "abcdefgh" }], { maxWidth: 5 });
        assertEqual(out.split("\n")[2], "abcd…");
    });
    runner.it('array rows work without a header list', () => {
        assertEqual(formatTable([["a", "bb"]], { header: false }), "a bb");
    });
});

runner.end();
