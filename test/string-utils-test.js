import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();

// Configuration for the utilities
// Note: string-utils does not strictly require file system paths, 
// but we provide a minimal config to satisfy the main getUtilities factory.
const TEST_CONFIG = {
    userAllowedPaths: [] 
};

const utils = getUtilities(TEST_CONFIG);

// Destructure string utils functions
const {
    toUrl,
    toCapitalize,
    toCapitalizeAll,
    toNormalString,
    getInitials,
    toCamelCase,
    parseCsv,
    base64Encode,
    base64Decode,
    stripHtml
} = utils;

runner.describe('String Utils', () => {

    // --- toUrl ---
    runner.it('toUrl: converts sentence to URL slug', () => {
        assertEqual(toUrl("Hello World"), "hello-world");
    });

    runner.it('toUrl: handles mixed case and special chars', () => {
        assertEqual(toUrl("Hello World! 123"), "hello-world-123");
    });

    runner.it('toUrl: trims whitespace', () => {
        assertEqual(toUrl("  Hello  World  "), "hello-world");
    });

    runner.it('toUrl: handles single word', () => {
        assertEqual(toUrl("Hello"), "hello");
    });


    // --- toCapitalize ---
    runner.it('toCapitalize: capitalizes first letter', () => {
        assertEqual(toCapitalize("hello"), "Hello");
    });

    runner.it('toCapitalize: lowercases rest of string', () => {
        assertEqual(toCapitalize("HELLO"), "Hello");
    });

    runner.it('toCapitalize: handles empty string', () => {
        assertEqual(toCapitalize(""), "");
    });

    runner.it('toCapitalize: handles single char', () => {
        assertEqual(toCapitalize("a"), "A");
        assertEqual(toCapitalize("A"), "A");
    });


    // --- toCapitalizeAll ---
    runner.it('toCapitalizeAll: capitalizes all words', () => {
        assertEqual(toCapitalizeAll("hello world"), "Hello World");
    });
    
    runner.it('toCapitalizeAll: preserves multiple spaces', () => {
        assertEqual(toCapitalizeAll("hello   world"), "Hello   World");
    });


    // --- toNormalString ---
    runner.it('toNormalString: converts camelCase to normal', () => {
        assertEqual(toNormalString("camelCase"), "Camel case");
    });

    runner.it('toNormalString: converts kebab-case to normal', () => {
        assertEqual(toNormalString("camel-case", "kebab-case"), "Camel case");
    });

    runner.it('toNormalString: converts snake_case to normal', () => {
        assertEqual(toNormalString("camel_case", "underscored"), "Camel case");
    });

    runner.it('toNormalString: handles single word', () => {
        assertEqual(toNormalString("hello"), "Hello");
    });

    runner.it('toNormalString: handles empty string', () => {
        assertEqual(toNormalString(""), "");
    });


    // --- getInitials ---
    runner.it('getInitials: gets initials from full name', () => {
        assertEqual(getInitials("John Doe"), "JD");
    });

    runner.it('getInitials: gets initials from single name', () => {
        assertEqual(getInitials("John"), "J");
    });

    runner.it('getInitials: handles multiple middle names', () => {
        assertEqual(getInitials("John Michael Doe"), "JMD");
    });

    runner.it('getInitials: handles empty string', () => {
        assertEqual(getInitials(""), null);
    });

    runner.it('getInitials: handles null input', () => {
        assertEqual(getInitials(null), null);
    });


    // --- toCamelCase ---
    runner.it('toCamelCase: converts string to camelCase', () => {
        assertEqual(toCamelCase("hello world"), "helloWorld");
    });

    runner.it('toCamelCase: converts kebab-case to camelCase', () => {
        assertEqual(toCamelCase("hello-world", true), "helloWorld");
    });

    runner.it('toCamelCase: handles initial capitalization', () => {
        assertEqual(toCamelCase("hello world", false, true), "HelloWorld");
    });

    runner.it('toCamelCase: handles single word', () => {
        assertEqual(toCamelCase("hello"), "hello");
        assertEqual(toCamelCase("hello", false, true), "Hello");
    });

    runner.it('toCamelCase: handles empty string', () => {
        assertEqual(toCamelCase(""), "");
    });

    // --- parseCsv (RFC-4180 cases) ---
    runner.it('parseCsv: basic rows', () => {
        assertEqual(parseCsv("a,b,c\n1,2,3").rows, [["a", "b", "c"], ["1", "2", "3"]]);
    });

    runner.it('parseCsv: quoted delimiter', () => {
        assertEqual(parseCsv('a,"b,1",c').rows, [["a", "b,1", "c"]]);
    });

    runner.it('parseCsv: quoted newline inside field', () => {
        assertEqual(parseCsv('a,"line1\nline2"').rows, [["a", "line1\nline2"]]);
    });

    runner.it('parseCsv: doubled quotes escape', () => {
        assertEqual(parseCsv('"He said ""hi""",next').rows, [['He said "hi"', "next"]]);
    });

    runner.it('parseCsv: CRLF record separators, no phantom final row', () => {
        assertEqual(parseCsv("a,b\r\nc,d\r\n").rows, [["a", "b"], ["c", "d"]]);
        assertEqual(parseCsv("a,b\r\nc,d").rows, [["a", "b"], ["c", "d"]]);
    });

    runner.it('parseCsv: empty fields and empty input', () => {
        assertEqual(parseCsv("a,,b").rows, [["a", "", "b"]]);
        assertEqual(parseCsv(""), { rows: [], truncated: false });
        assertEqual(parseCsv("\n").rows, [[""]]);
    });

    runner.it('parseCsv: custom delimiter', () => {
        assertEqual(parseCsv("a;b\nc;d", { delimiter: ";" }).rows, [["a", "b"], ["c", "d"]]);
    });

    runner.it('parseCsv: custom escape character', () => {
        assertEqual(parseCsv('"a\\"b"', { escape: "\\" }).rows, [['a"b']]);
        assertEqual(parseCsv('"a\\\\b"', { escape: "\\" }).rows, [["a\\b"]]);
    });

    runner.it('parseCsv: maxRows caps and flags truncated', () => {
        const res = parseCsv("1\n2\n3\n4\n5", { maxRows: 3 });
        assertEqual(res.rows, [["1"], ["2"], ["3"]]);
        assertTrue(res.truncated === true);
        const all = parseCsv("1\n2\n3\n4\n5", { maxRows: 0 });
        assertEqual(all.rows.length, 5);
        assertTrue(all.truncated === false);
    });

    runner.it('parseCsv: preserves whitespace inside/outside quotes', () => {
        assertEqual(parseCsv(" a , b ").rows, [[" a ", " b "]]);
        assertEqual(parseCsv('" a "') .rows, [[" a "]]);
    });

    // --- base64 ---
    runner.it('base64: encode/decode round-trips UTF-8', () => {
        const original = "héllo ✓ 世界 \n\t";
        assertEqual(base64Decode(base64Encode(original)), original);
    });

    runner.it('base64: known vectors', () => {
        assertEqual(base64Encode("Hello"), "SGVsbG8=");
        assertEqual(base64Decode("SGVsbG8="), "Hello");
        assertEqual(base64Decode("SGVsbG8"), "Hello"); // unpadded input accepted
        assertEqual(base64Decode("QQ=="), "A");
    });

    runner.it('base64: rejects illegal characters, mid-padding, impossible lengths', () => {
        const invalid = ["a!b", "a=b=", "a", "====", "a b="];
        for (const input of invalid) {
            let threw = false;
            try { base64Decode(input); } catch { threw = true; }
            assertTrue(threw, `"${input}" must be rejected as invalid base64`);
        }
    });

    // --- stripHtml (mission #12) ---

    runner.it('stripHtml: keeps text, drops inline tags, block tags → newlines', () => {
        const out = stripHtml("<p>Hello <b>world</b></p><p>Again</p>");
        assertEqual(out, "Hello world\n\nAgain");
    });

    runner.it('stripHtml: drops comments, script/style content, and non-content containers', () => {
        const html = "<div><script>var x=1;</script><style>p{color:red}</style><!-- note -->Visible</div>";
        const out = stripHtml(html);
        assertEqual(out, "Visible");
    });

    runner.it('stripHtml: list items become bullets', () => {
        const out = stripHtml("<ul><li>one</li><li>two</li></ul>");
        assertEqual(out, "- one\n- two");
    });

    runner.it('stripHtml: decodes numeric + named entities, leaves unknown verbatim', () => {
        const out = stripHtml("<p>&amp;&lt;&gt;&#65;&#x42;&hellip;&nosuchentity;</p>");
        assertEqual(out, "&<>AB…&nosuchentity;");
    });

    runner.it('stripHtml: collapses whitespace and NBSP, trims result', () => {
        const out = stripHtml("<p>  a&nbsp;&nbsp;b   c  </p>");
        assertEqual(out, "a b c");
    });

    runner.it('stripHtml: keeps <title> text, drops the tag', () => {
        const out = stripHtml("<head><title>My Page</title></head><body>Hi</body>");
        assertTrue(out.includes("My Page"), out);
        assertTrue(out.includes("Hi"), out);
    });

    runner.it('stripHtml: never throws on null/undefined/non-string', () => {
        assertEqual(stripHtml(null), "");
        assertEqual(stripHtml(undefined), "");
        assertEqual(stripHtml(12345), "12345");
    });

    runner.it('stripHtml: unterminated script consumes the rest (browser-like)', () => {
        const out = stripHtml("<p>before</p><script>oops no close");
        assertEqual(out, "before");
    });
});

// Helper assertions
function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}

function assertTrue(val, msg = "") {
    if (!val) throw new Error(`${msg ? msg + ": " : ""}Expected truthy value but got ${val}`);
}

function assertFalse(val, msg = "") {
    if (val) throw new Error(`${msg ? msg + ": " : ""}Expected falsy value but got ${val}`);
}

runner.describe('Codec: base64url', () => {
    runner.it('encode uses -/_ alphabet and drops padding', () => {
        assertEqual(utils.base64UrlEncode("?~"), "P34");
        assertEqual(utils.base64UrlEncode("subjects?_d"), "c3ViamVjdHM_X2Q");
    });
    runner.it('round-trips UTF-8 incl. multi-byte', () => {
        assertEqual(utils.base64UrlDecode(utils.base64UrlEncode("a?b~c €")), "a?b~c €");
    });
    runner.it('decode accepts optional padding, rejects +// and impossible lengths', () => {
        assertEqual(utils.base64UrlDecode("c3ViamVjdHM_X2Q="), "subjects?_d");
        let threw = 0;
        try { utils.base64UrlDecode("ab+d"); } catch { threw += 1; }
        try { utils.base64UrlDecode("a"); } catch { threw += 1; }
        assertEqual(threw, 2);
    });
});

runner.describe('Codec: hex', () => {
    runner.it('round-trips UTF-8; known vector', () => {
        assertEqual(utils.hexEncode("héllo"), "68c3a96c6c6f");
        assertEqual(utils.hexDecode("68c3a96c6c6f"), "héllo");
    });
    runner.it('rejects odd length and non-hex', () => {
        let threw = 0;
        try { utils.hexDecode("abc"); } catch { threw += 1; }
        try { utils.hexDecode("zz"); } catch { threw += 1; }
        assertEqual(threw, 2);
    });
});

runner.describe('Codec: base32', () => {
    runner.it('RFC 4648 padded vectors', () => {
        assertEqual(utils.base32Encode("f"), "MY======");
        assertEqual(utils.base32Encode("fo"), "MZXQ====");
        assertEqual(utils.base32Encode("foo"), "MZXW6===");
        assertEqual(utils.base32Encode("foob"), "MZXW6YQ=");
        assertEqual(utils.base32Encode("fooba"), "MZXW6YTB");
        assertEqual(utils.base32Encode("foobar"), "MZXW6YTBOI======");
    });
    runner.it('unpadded variant + case-insensitive decode + round-trip', () => {
        assertEqual(utils.base32Encode("foobar", { padding: false }), "MZXW6YTBOI");
        assertEqual(utils.base32Decode("mzxw6ytboi"), "foobar");
        assertEqual(utils.base32Decode("MZXW6YTBOI======"), "foobar");
        assertEqual(utils.base32Decode(utils.base32Encode("€ ✓")), "€ ✓");
    });
    runner.it('rejects non-alphabet chars and impossible group sizes', () => {
        let threw = 0;
        try { utils.base32Decode("AB1="); } catch { threw += 1; } // '1' illegal
        try { utils.base32Decode("A"); } catch { threw += 1; }     // %8 === 1
        try { utils.base32Decode("ABC"); } catch { threw += 1; }    // %8 === 3
        try { utils.base32Decode("ABCDEF"); } catch { threw += 1; } // %8 === 6
        assertEqual(threw, 4);
    });
});

runner.describe('extractRegexAll', () => {
    runner.it('match + index + captures + named groups, every occurrence', () => {
        const r = utils.extractRegexAll("2026-01-02 and 2026-12-31", "(?<y>\\d{4})-(\\d{2})-(\\d{2})");
        assertEqual(r.count, 2);
        assertEqual(r.matches[1].index, 15);
        assertEqual(JSON.stringify(r.matches[0].captures), '["2026","01","02"]');
        assertEqual(r.matches[0].groups.y, "2026");
    });
    runner.it('forces global; honors case-insensitivity', () => {
        assertEqual(utils.extractRegexAll("Ab AB", "ab", "i").count, 2);
    });
    runner.it('zero matches → count 0; invalid pattern → error field, no throw', () => {
        assertEqual(utils.extractRegexAll("abc", "xyz").count, 0);
        const bad = utils.extractRegexAll("x", "[");
        assertEqual(bad.count, 0);
        assertTrue(typeof bad.error === "string");
    });
});

runner.end();
