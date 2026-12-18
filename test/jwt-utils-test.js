import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({ userAllowedPaths: [] });
const { decodeJwt, base64UrlEncode } = utils;

function assertEqual(actual, expected, msg = "") {
    if (actual !== expected) throw new Error(`${msg ? msg + ": " : ""}expected ${JSON.stringify(expected)} got ${JSON.stringify(actual)}`);
}
function assertOk(res, msg = "") {
    if (!res || res.statusOk !== true) throw new Error(`${msg}: ${JSON.stringify(res)}`);
}
function assertFail(res, msg = "") {
    if (!res || res.statusOk !== false || typeof res.message !== "string") throw new Error(`${msg}: ${JSON.stringify(res)}`);
}

const seg = (o) => base64UrlEncode(JSON.stringify(o));
const futureExp = Math.floor(Date.now() / 1000) + 3600;
const pastExp = Math.floor(Date.now() / 1000) - 3600;

runner.describe('JWT: decodeJwt (decode-only)', () => {
    runner.it('header + payload + signature with formatted timestamp claims', () => {
        const tok = seg({ alg: "HS256", typ: "JWT" }) + "." + seg({ sub: "123", iat: 1516239022, exp: futureExp }) + ".SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
        const r = decodeJwt(tok);
        assertOk(r);
        assertEqual(r.unverified, true);
        assertEqual(r.header.alg, "HS256");
        assertEqual(r.payload.sub, "123");
        assertEqual(r.signature, "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c");
        assertEqual(r.claimsFormatted.iat, "2018-01-18T01:30:22.000Z");
        assertEqual(r.expired, false);
    });
    runner.it('past exp → expired:true', () => {
        const tok = seg({ alg: "none" }) + "." + seg({ exp: pastExp }) + ".";
        const r = decodeJwt(tok);
        assertOk(r);
        assertEqual(r.expired, true);
    });
    runner.it('empty signature (alg:none convention) still decodes', () => {
        const r = decodeJwt(seg({ alg: "none" }) + "." + seg({ hello: "world" }) + ".");
        assertOk(r);
        assertEqual(r.signature, "");
    });
    runner.it('rejects wrong part counts without throwing', () => {
        assertFail(decodeJwt("nope"));
        assertFail(decodeJwt("a.b"));
        assertFail(decodeJwt("a.b.c.d"));
        assertFail(decodeJwt(""));
        assertFail(decodeJwt(null));
    });
    runner.it('rejects non-base64url segments and non-JSON/non-object payloads', () => {
        assertFail(decodeJwt("a!b.c.d"));
        assertFail(decodeJwt(seg("plain string") + "." + seg({}) + ".s"));
        assertFail(decodeJwt(seg({}) + "." + seg([1, 2]) + ".s"));
    });
    runner.it('non-numeric timestamp claims are simply not formatted', () => {
        const r = decodeJwt(seg({}) + "." + seg({ exp: "later" }) + ".s");
        assertOk(r);
        assertEqual(r.claimsFormatted.exp, undefined);
        assertEqual(r.expired, undefined);
    });
});

runner.end();
