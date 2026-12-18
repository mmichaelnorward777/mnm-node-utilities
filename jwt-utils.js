/**
 * jwt-utils.js — DECODE-ONLY JWT inspection (mission #11, 2026-12-18).
 *
 * Splits a token, base64url-decodes header + payload as JSON, and formats
 * the standard timestamp claims. NO signature verification, NO secret
 * handling — a decoded payload is UNTRUSTED data, and the result says so.
 * Never throws — `{ statusOk, … }` envelopes.
 */
export default function getJwtUtils() {

    // Strict base64url (RFC 4648 §5, optional trailing padding accepted).
    function decodeSegment(segment) {
        if (!/^[A-Za-z0-9_-]*={0,2}$/.test(segment)) {
            throw new Error("segment is not base64url");
        }
        const unpadded = segment.replace(/=+$/, "");
        if (unpadded.length % 4 === 1) {
            throw new Error("segment has an impossible base64url length");
        }
        return Buffer.from(unpadded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    }

    function decodeJwt(token) {
        const raw = String(token ?? "").trim();
        const parts = raw.split(".");
        if (parts.length !== 3 || parts[0] === "" || parts[1] === "") {
            return { statusOk: false, message: "A JWT must have exactly three non-empty dot-separated parts (header.payload.signature)" };
        }
        let header, payload;
        try {
            header = JSON.parse(decodeSegment(parts[0]));
        } catch (err) {
            return { statusOk: false, message: `Invalid JWT header: ${err.message}` };
        }
        try {
            payload = JSON.parse(decodeSegment(parts[1]));
        } catch (err) {
            return { statusOk: false, message: `Invalid JWT payload: ${err.message}` };
        }
        if (typeof header !== "object" || header === null || typeof payload !== "object" || payload === null || Array.isArray(header) || Array.isArray(payload)) {
            return { statusOk: false, message: "JWT header and payload must both decode to JSON objects" };
        }

        const claimsFormatted = {};
        for (const claim of ["iat", "exp", "nbf"]) {
            if (typeof payload[claim] === "number" && Number.isFinite(payload[claim])) {
                claimsFormatted[claim] = new Date(payload[claim] * 1000).toISOString();
            }
        }
        const result = {
            statusOk: true,
            unverified: true,
            header,
            payload,
            signature: parts[2],
            claimsFormatted
        };
        if (typeof payload.exp === "number" && Number.isFinite(payload.exp)) {
            result.expired = Date.now() > payload.exp * 1000;
        }
        return result;
    }

    return {
        decodeJwt
    };
}
