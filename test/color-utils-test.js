import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({ userAllowedPaths: [] });
const { colorConvert, contrastRatio } = utils;

function assertEqual(actual, expected, msg = "") {
    if (actual !== expected) throw new Error(`${msg ? msg + ": " : ""}expected ${JSON.stringify(expected)} got ${JSON.stringify(actual)}`);
}
function assertOk(res, msg = "") {
    if (!res || res.statusOk !== true) throw new Error(`${msg}: ${JSON.stringify(res)}`);
}
function assertFail(res, msg = "") {
    if (!res || res.statusOk !== false || typeof res.message !== "string") throw new Error(`${msg}: ${JSON.stringify(res)}`);
}

runner.describe('Color: colorConvert', () => {
    runner.it('hex → full representation (red)', () => {
        const r = colorConvert("#ff0000");
        assertOk(r);
        assertEqual(r.hex, "#ff0000");
        assertEqual(JSON.stringify(r.rgb), JSON.stringify({ r: 255, g: 0, b: 0, a: 1 }));
        assertEqual(JSON.stringify(r.hsl), JSON.stringify({ h: 0, s: 100, l: 50 }));
        assertEqual(r.css.rgb, "rgb(255, 0, 0)");
    });
    runner.it('shorthand + 4-digit hex expand (no-alpha first)', () => {
        assertEqual(colorConvert("#abc").hex, "#aabbcc");
        assertEqual(colorConvert("#11223344").hex, "#11223344");
    });
    runner.it('alpha-bearing css forms carry alpha through', () => {
        assertEqual(colorConvert("rgba(255, 0, 0, 0.5)").hex, "#ff000080");
        assertEqual(JSON.stringify(colorConvert("rgb(1 2 3 / 50%)").rgb), JSON.stringify({ r: 1, g: 2, b: 3, a: 0.5 }));
    });
    runner.it('rgb comma + percent + space syntax', () => {
        assertEqual(colorConvert("rgb(100%, 50%, 0%)").hex, "#ff8000");
        assertEqual(colorConvert("rgb(0 128 255)").hex, "#0080ff");
    });
    runner.it('hsl → rgb known vectors', () => {
        assertEqual(colorConvert("hsl(240, 100%, 50%)").hex, "#0000ff");
        assertEqual(colorConvert("hsl(120, 50%, 50%)").hex, "#40bf40");
        assertEqual(colorConvert("hsl(210deg 100% 50%)").hex, "#0080ff");
    });
    runner.it('hsla keeps alpha', () => {
        const r = colorConvert("hsla(240, 100%, 50%, 0.25)");
        assertOk(r);
        assertEqual(r.rgb.a, 0.25);
        assertEqual(r.css.hsl, "hsla(240, 100%, 50%, 0.25)");
    });
    runner.it('out-of-range channels clamp (300 → 255)', () => {
        assertEqual(colorConvert("rgb(300,0,0)").hex, "#ff0000");
    });
    runner.it('garbage, wrong shapes, trailing-comma legacy → statusOk:false', () => {
        assertFail(colorConvert("notacolor"));
        assertFail(colorConvert("#12345"));
        assertFail(colorConvert("rgb(1,2)"));
        assertFail(colorConvert("rgba(1,2,3,)"));
        assertFail(colorConvert(""));
        assertFail(colorConvert(null));
    });
});

runner.describe('Color: contrastRatio (WCAG)', () => {
    runner.it('black on white = 21 (all pass flags)', () => {
        const r = contrastRatio("#000", "#fff");
        assertOk(r);
        assertEqual(r.ratio, 21);
        assertEqual(r.wcag.AA_normal, true);
        assertEqual(r.wcag.AAA_normal, true);
    });
    runner.it('#767676 on white = 4.54 (the AA boundary)', () => {
        const r = contrastRatio("#767676", "#ffffff");
        assertOk(r);
        assertEqual(r.ratio, 4.54);
        assertEqual(r.wcag.AA_normal, true);
    });
    runner.it('#777777 on white = 4.48 (fails AA normal, passes AA large)', () => {
        const r = contrastRatio("#777777", "#ffffff");
        assertOk(r);
        assertEqual(r.ratio, 4.48);
        assertEqual(r.wcag.AA_normal, false);
        assertEqual(r.wcag.AA_large, true);
    });
    runner.it('order-insensitive; same color = 1', () => {
        assertEqual(contrastRatio("#fff", "#000").ratio, 21);
        assertEqual(contrastRatio("#ff0000", "rgb(255, 0, 0)").ratio, 1);
    });
    runner.it('unparsable color → statusOk:false, never throws', () => {
        assertFail(contrastRatio("nope", "#fff"));
        assertFail(contrastRatio("#fff", "nope"));
    });
});

runner.end();
