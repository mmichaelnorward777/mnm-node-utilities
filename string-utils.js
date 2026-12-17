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

    return {
        toUrl,
        toCapitalize,
        toCapitalizeAll,
        toNormalString,
        getInitials,
        toCamelCase,
        parseCsv,
        base64Encode,
        base64Decode
    }

}