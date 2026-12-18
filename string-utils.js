/**
 * Common named HTML entities for stripHtml (typographic set — accented letters
 * in the wild are UTF-8 bytes, not entities). `shy` decodes to nothing.
 */
const HTML_NAMED_ENTITIES = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
    nbsp: "\u00a0", shy: "", ensp: " ", emsp: " ", thinsp: " ",
    copy: "©", reg: "®", trade: "™", deg: "°", micro: "µ",
    middot: "·", bull: "•", hellip: "…", prime: "′", Prime: "″",
    lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„",
    laquo: "«", raquo: "»",
    ndash: "–", mdash: "—", minus: "−",
    times: "×", divide: "÷", plusmn: "±",
    frac14: "¼", frac12: "½", frac34: "¾", sup1: "¹", sup2: "²", sup3: "³",
    cent: "¢", pound: "£", yen: "¥", euro: "€", curren: "¤",
    sect: "§", para: "¶", dagger: "†", Dagger: "‡", permil: "‰",
    larr: "←", uarr: "↑", rarr: "→", darr: "↓", harr: "↔",
    ne: "≠", le: "≤", ge: "≥", equiv: "≡",
};

/**
 * Best-effort plain-text extraction from HTML (mission #12, 2026-12-18).
 *
 * REGEX-BASED — explicitly NOT an HTML parser. A real parser was rejected
 * 2026-12-14 and the zero-dependency rule keeps one out; this closes the
 * "fetched pages are raw markup" gap `fetch-url` opened without a dependency.
 *
 * Behavior: comments and non-content containers (script/style/noscript/
 * template/svg/math — including their content) are dropped; <title> text is
 * kept; <br> and block-level open/close tags become line breaks; <li> opens a
 * "- " bullet (nesting depth is not tracked); table cells are space-separated;
 * numeric entities (decimal + hex) and the ~50 most common named entities are
 * decoded; unknown entities stay verbatim; whitespace runs collapse (so <pre>
 * formatting is NOT preserved).
 *
 * Documented regex limitations (best-effort by design): a ">" inside an
 * attribute value swallows text up to that bracket; malformed markup degrades
 * to "whatever remains after stripping", never a throw. Unterminated
 * comments/scripts consume the rest of the input (browser-like).
 */
export function stripHtml(html) {
    let text = html === null || html === undefined ? "" : String(html);

    // 1. comments (unterminated → to end of input, like a browser's parser)
    text = text.replace(/<!--[\s\S]*?(?:-->|$)/g, "");

    // 2. non-content containers WITH content (unterminated → to end)
    text = text.replace(/<(script|style|noscript|template|svg|math)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, "");

    // 3. processing instructions / doctypes before the generic tag pass
    text = text.replace(/<\?[\s\S]*?(?:\?>|$)/g, "");
    text = text.replace(/<!doctype[^>]*>/gi, "");

    // 4. <title> keeps its text on its own line (useful metadata for agents)
    text = text.replace(/<title[^>]*>([\s\S]*?)<\/title\s*>/gi, "\n$1\n");

    // 5. line breaks: <br>, then block-level open/close; list items get bullets
    text = text.replace(/<br\s*\/?>/gi, "\n");
    text = text.replace(/<\/?(p|div|section|article|header|footer|nav|aside|main|h[1-6]|ul|ol|table|thead|tbody|tfoot|tr|blockquote|pre|figure|figcaption|dl|dt|dd|form|fieldset|details|summary|address|center|body|head|html|hr)\b[^>]*>/gi, "\n");
    text = text.replace(/<li\b[^>]*>/gi, "\n- ");
    text = text.replace(/<\/?(td|th)\b[^>]*>/gi, " ");

    // 6. anything that still looks like a tag goes; stray "<" without ">" stays
    text = text.replace(/<[^>]*>/g, "");

    // 7. entities: numeric (decimal + hex) + the common named set
    text = text.replace(/&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,31});/g, (match, body) => {
        if (body[0] === "#") {
            const code = body[1] === "x" || body[1] === "X"
                ? parseInt(body.slice(2), 16)
                : parseInt(body.slice(1), 10);
            if (Number.isInteger(code) && code >= 0 && code <= 0x10FFFF) {
                return String.fromCodePoint(code);
            }
            return match;
        }
        const named = HTML_NAMED_ENTITIES[body];
        return named === undefined ? match : named;
    });

    // 8. whitespace normalization: invisible chars dropped, NBSP-family → space,
    //    horizontal runs collapse, lines trim, no triple newlines.
    text = text.replace(/[\u200b\u200c\u200d\ufeff]/g, "");
    text = text.replace(/[\u00a0\u2007\u202f]/g, " ");
    text = text.replace(/[^\S\n]{2,}/g, " ");
    text = text.replace(/(^|\n) +/g, "$1");
    text = text.replace(/ +(?=\n|$)/g, "");
    text = text.replace(/\n{3,}/g, "\n\n");

    return text.trim();
}

export default function getStringUtils()   {

    function toUrl(str) {
        return Array.from(str.toLowerCase().trim().replace(/[^a-zA-Z0-9]/g, " ").split(" ")).reduce((a, b) => {
            if (b.trim() !== "") {
                a.push(b);
            }
            return a;
        }, []).join("-");
    }

    function toCapitalize(str) {
        return str.split("").map((char, index) => index === 0 ? char.toUpperCase() : char.toLowerCase()).join("").trim();
    }

    function toCapitalizeAll(str) {
        return str.split(" ").map(item => toCapitalize(item.trim())).join(" ");
    }

    function toNormalString(str, previousFormat = "camel-case") {
        if (previousFormat === "camel-case") {
            str = str.replace(/([A-Z])/g, (char) => ` ${char.toUpperCase()}`);
        } else if (previousFormat === "underscored") {
            str = str.split("_").map(item => toCapitalize(item)).join(" ");
        } else {
            str = str.split("-").map(item => toCapitalize(item)).join(" ");
        }
        return toCapitalize(str);
    }

    function getInitials(str) {
        return typeof str === "string" && str.length ? toNormalString(str.trim()).split(" ").map(word => word.charAt(0).toUpperCase()).join("") : null;
    }

    function toCamelCase(str, url = false, initialCap = false) {
        let separator = url ? "-" : " ";
        return str.toLowerCase().split(`${separator}`).map((item, index) => index === 0 && !initialCap ? item : toCapitalize(item)).join("");
    }

    /**
     * RFC-4180-style CSV parser (spec-accurate state machine, zero deps).
     * Handles quoted delimiters, quoted newlines (LF and CRLF), doubled-quote
     * escapes (""), the custom `escape` char, and a trailing final line break
     * (does NOT produce a phantom empty row).
     *
     * Returns { rows, truncated }: rows is an array of string arrays
     * (header row included, if present). `maxRows` (0 = unlimited) caps the
     * row count; when the cap cuts input short, `truncated` is true.
     */
    function parseCsv(data, { delimiter = ",", quote = '"', escape = '"', maxRows = 0 } = {}) {

        const text = String(data ?? "");
        if (text === "") return { rows: [], truncated: false };

        const rows = [];
        let row = [];
        let field = "";
        let startOfField = true; // a quote only OPENS a quoted field here (RFC-strict)
        let inQuotes = false;
        let truncated = false;

        const endField = () => { row.push(field); field = ""; startOfField = true; };
        const endRow = () => { row.push(field); rows.push(row); row = []; field = ""; startOfField = true; };

        for (let i = 0; i < text.length; i += 1) {
            if (maxRows > 0 && rows.length >= maxRows) {
                truncated = true;
                break; // a partial row at the cap is dropped (truncated reports it)
            }
            const ch = text[i];

            if (inQuotes) {
                if (ch === escape) {
                    const next = text[i + 1];
                    if (next === quote) { field += quote; i += 1; continue; } // RFC "" doubling
                    if (next === escape) { field += escape; i += 1; continue; } // custom escape char
                }
                if (ch === quote) {
                    inQuotes = false;
                    startOfField = false;
                    continue;
                }
                field += ch; // delimiters/newlines inside quotes are literal
                continue;
            }

            if (ch === quote && startOfField) {
                inQuotes = true;
                startOfField = false;
                continue;
            }
            if (ch === delimiter) {
                endField();
                continue;
            }
            if (ch === "\r") {
                if (text[i + 1] === "\n") i += 1;
                endRow();
                continue;
            }
            if (ch === "\n") {
                endRow();
                continue;
            }
            field += ch;
            startOfField = false;
        }

        // Flush a pending row (content after the last newline). A string ending
        // on a newline produces no phantom empty row.
        if (!truncated && (field !== "" || row.length > 0 || !startOfField)) {
            endRow();
        }

        return { rows, truncated };
    }

    function base64Encode(str, encoding = "utf8") {
        return Buffer.from(String(str), encoding).toString("base64");
    }

    function base64Decode(str) {
        const raw = String(str);
        // Strict validation: legal alphabet, padding only at the end (≤2), and
        // an unpadded length of 4n+1 is impossible. Buffer.from would silently
        // ignore all of that — better to reject garbage than return it mangled.
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(raw)) {
            throw new Error("Invalid base64 input");
        }
        const unpadded = raw.replace(/=+$/, "");
        if (unpadded.length % 4 === 1) {
            throw new Error("Invalid base64 input");
        }
        return Buffer.from(unpadded, "base64").toString("utf8");
    }

    /**
     * RFC 4648 §5 base64url (URL- and filename-safe alphabet `-`/`_`,
     * NO padding — the JWT convention). Input is read as UTF-8 text (or any
     * Buffer encoding name).
     */
    function base64UrlEncode(str, encoding = "utf8") {
        return Buffer.from(String(str), encoding).toString("base64url");
    }

    /**
     * Strict base64url decode. Rejects the standard-base64 alphabet chars
     * (`+`, `/`) and impossible lengths; optional trailing padding is accepted
     * (some encoders emit it) but the alphabet is enforced.
     */
    function base64UrlDecode(str) {
        const raw = String(str);
        if (!/^[A-Za-z0-9_-]*={0,2}$/.test(raw)) {
            throw new Error("Invalid base64url input");
        }
        const unpadded = raw.replace(/=+$/, "");
        if (unpadded.length % 4 === 1) {
            throw new Error("Invalid base64url input");
        }
        return Buffer.from(unpadded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    }

    /** UTF-8 text → lowercase hex (base16). */
    function hexEncode(str) {
        return Buffer.from(String(str), "utf8").toString("hex");
    }

    /** Strict hex decode (even length, hex digits only) → UTF-8 text. */
    function hexDecode(str) {
        const raw = String(str);
        if (!/^[0-9A-Fa-f]*$/.test(raw) || raw.length % 2 === 1) {
            throw new Error("Invalid hex input");
        }
        return Buffer.from(raw, "hex").toString("utf8");
    }

    // RFC 4648 §6 base32 alphabet.
    const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    /**
     * UTF-8 text → base32 (RFC 4648). Padding ("=" to the next multiple of 8)
     * is ON by default; pass { padding: false } for the unpadded variant.
     */
    function base32Encode(str, { padding = true } = {}) {
        const bytes = Buffer.from(String(str), "utf8");
        let bits = 0;
        let value = 0;
        let out = "";
        for (const byte of bytes) {
            value = (value << 8) | byte;
            bits += 8;
            while (bits >= 5) {
                out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
                bits -= 5;
            }
        }
        if (bits > 0) {
            out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
        }
        if (padding) {
            while (out.length % 8 !== 0) out += "=";
        }
        return out;
    }

    /**
     * Strict base32 decode (case-insensitive input, optional padding).
     * Rejects non-alphabet chars and the impossible group sizes 1/3/6;
     * non-zero trailing padding bits are tolerated (lenient on the last symbol).
     */
    function base32Decode(str) {
        const stripped = String(str).replace(/=+$/, "");
        if (!/^[A-Za-z2-7]*$/.test(stripped)) {
            throw new Error("Invalid base32 input");
        }
        const raw = stripped.toUpperCase();
        if ([1, 3, 6].includes(raw.length % 8)) {
            throw new Error("Invalid base32 input");
        }
        let bits = 0;
        let value = 0;
        const bytes = [];
        for (const ch of raw) {
            value = (value << 5) | BASE32_ALPHABET.indexOf(ch);
            bits += 5;
            if (bits >= 8) {
                bytes.push((value >>> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return Buffer.from(bytes).toString("utf8");
    }

    /**
     * All regex matches with positions and captures. `flags` must not include
     * "s" semantics surprises — it is "g" by default; pass e.g. "gi".
     * Returns { matches: [{ match, index, captures?, groups? }], count };
     * an invalid pattern reports { matches: [], count: 0, error } (never throws,
     * same contract as searchInFiles).
     */
    function extractRegexAll(str, pattern, flags = "g") {
        const effectiveFlags = flags.includes("g") ? flags : `${flags}g`;
        let regex;
        try {
            regex = new RegExp(pattern, effectiveFlags);
        } catch (err) {
            return { matches: [], count: 0, error: `Invalid regular expression: ${err.message}` };
        }
        const text = String(str ?? "");
        const matches = [];
        for (const m of text.matchAll(regex)) {
            const entry = { match: m[0], index: m.index };
            if (m.length > 1) entry.captures = m.slice(1);
            if (m.groups) entry.groups = m.groups;
            matches.push(entry);
        }
        return { matches, count: matches.length };
    }

    return {
        toUrl,
        toCapitalize,
        toCapitalizeAll,
        toNormalString,
        getInitials,
        toCamelCase,
        parseCsv,
        base64Encode,
        base64Decode,
        stripHtml,
        base64UrlEncode,
        base64UrlDecode,
        hexEncode,
        hexDecode,
        base32Encode,
        base32Decode,
        extractRegexAll
    }

}