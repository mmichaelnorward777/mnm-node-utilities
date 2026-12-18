## Module: `string-utils`

This module provides a set of utility functions for string manipulation, including formatting, case conversion, slug generation, and abbreviation extraction. These utilities are essential for preparing data for URLs, database keys, or user-facing display text.

### Testing the Module

To run the tests for this module, ensure you are in the project root directory and execute the following command:

```bash
npm run test-string-utils
```

### API Reference

#### 1. `toUrl(str)`

Converts a string into a URL-friendly slug by lowercasing, trimming, removing special characters, and replacing spaces with hyphens.

*   **Arguments:**
    *   `str` (`string`): The input string to convert.
*   **Returns:**
    *   `string`: A URL-safe slug (e.g., `"hello-world"`).
*   **Throws:**
    *   None.

#### 2. `toCapitalize(str)`

Capitalizes the first letter of a string and lowercases the rest.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The capitalized string (e.g., `"Hello"`).
*   **Throws:**
    *   None.

#### 3. `toCapitalizeAll(str)`

Capitalizes the first letter of every word in a string.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The string with all words capitalized (e.g., `"Hello World"`).
*   **Throws:**
    *   None.

#### 4. `toNormalString(str, previousFormat)`

Converts a formatted string (like `camelCase`, `kebab-case`, or `snake_case`) into a readable string with spaces: the words are separated, and the result is capitalized like a sentence (only the first letter is uppercased; the rest is lowercased).

*   **Arguments:**
    *   `str` (`string`): The input string.
    *   `previousFormat` (`string`, optional): The previous formatting style.
        *   `"camel-case"` (default): e.g., `"helloWorld"` -> `"Hello world"`.
        *   `"kebab-case"`: e.g., `"hello-world"` -> `"Hello world"`.
        *   `"underscored"`: e.g., `"hello_world"` -> `"Hello world"`.
*   **Returns:**
    *   `string`: The normalised string (e.g., `"Hello World"`).
*   **Throws:**
    *   None.

#### 5. `getInitials(str)`

Extracts the initials from a full name or string.

*   **Arguments:**
    *   `str` (`string`): The input string (e.g., `"John Doe"`).
*   **Returns:**
    *   `string` | `null`: The initials in uppercase (e.g., `"JD"`), or `null` if the input is empty or null.
*   **Throws:**
    *   None.

#### 6. `toCamelCase(str, url, initialCap)`

Converts a string into `camelCase` or `PascalCase`.

*   **Arguments:**
    *   `str` (`string`): The input string.
    *   `url` (`boolean`, optional): If `true`, treats hyphens (`-`) as separators instead of spaces.
    *   `initialCap` (`boolean`, optional): If `true`, capitalizes the first letter of the resulting camelCase string (PascalCase).
*   **Returns:**
    *   `string`: The camelCase string (e.g., `"helloWorld"` or `"HelloWorld"`).
*   **Throws:**
    *   None.
#### 7. `parseCsv(data, { delimiter, quote, escape, maxRows })`

RFC-4180-style CSV parser — a spec-accurate state machine, zero dependencies.

*   **Arguments:**
    *   `data` (`string`): the CSV text.
    *   `delimiter` (`string`, optional): field delimiter (default `","`).
    *   `quote` (`string`, optional): quote character (default `"`).
    *   `escape` (`string`, optional): escape character inside quoted fields (default `"` — the RFC doubling rule; a custom char like `\` escapes the quote and itself).
    *   `maxRows` (`number`, optional): row cap, `0` = unlimited (default).
*   **Returns:**
    *   `{ rows: string[][], truncated: boolean }` — the header row is included when present; empty input yields `{ rows: [], truncated: false }`. A trailing final line break does NOT produce a phantom row. Quoted fields may contain delimiters, raw newlines (LF/CRLF), and escaped quotes; whitespace inside and outside quotes is preserved verbatim.
*   **Throws:**
    *   None.

#### 8. `base64Encode(str, encoding)`

Encodes text to base64.

*   **Arguments:**
    *   `str` (`string`): the text.
    *   `encoding` (`string`, optional): input text encoding (default `"utf8"`).
*   **Returns:**
    *   `string`: the base64 digest.
*   **Throws:**
    *   None.

#### 9. `base64Decode(str)`

Decodes base64 to UTF-8 with **strict validation** — `Buffer.from` silently ignores garbage; this function rejects it instead of returning it mangled.

*   **Arguments:**
    *   `str` (`string`): base64 input (padding optional; unpadded lengths of `4n+1` are impossible and rejected; padding mid-string or more than two `=` is rejected; illegal characters rejected).
*   **Returns:**
    *   `string`: the decoded UTF-8 text.
*   **Throws:**
    *   `Error` (`Invalid base64 input`) on invalid input.

#### 10. `stripHtml(html)`

Best-effort plain-text extraction from HTML markup — **regex-based, explicitly NOT an HTML parser**. A real parser was rejected (2026-12-14) and the zero-dependency rule keeps one out; this closes the "fetched pages are raw markup" gap `fetch-url` opened without a dependency. It is a named module export (`import { stripHtml } from 'mnm-node-utilities/string-utils.js'`) and also returned by the factory, and it powers `fetchUrl`'s `extractText` option.

Behavior: comments and non-content containers (`script`, `style`, `noscript`, `template`, `svg`, `math` — content included) are dropped; `<title>` text is kept; `<br>` and block-level open/close tags become line breaks; `<li>` opens a `- ` bullet (nesting depth not tracked); table cells are space-separated; numeric entities (decimal + hex) and ~50 common named entities decode (unknown entities stay verbatim); whitespace runs collapse, so `<pre>` formatting is **not** preserved.

Documented regex limitations (best-effort by design): a `>` inside an attribute value swallows text up to that bracket; malformed markup degrades to "whatever remains after stripping", never a throw. Unterminated comments/scripts consume the rest of the input (browser-like).

*   **Arguments:**
    *   `html` (`string`): HTML source (UTF-8). `null`/`undefined` ? `""`.
*   **Returns:**
    *   `string`: The extracted plain text (whitespace normalized).
*   **Throws:**
    *   None.

#### 11. `base64UrlEncode(str, encoding = "utf8")`

RFC 4648 §5 base64url (URL/filename-safe alphabet `-_`, **no padding** — the JWT convention). Input read as UTF-8 (or any Buffer encoding name).

*   **Arguments:** `str` (`string`); `encoding` (`string`, optional).
*   **Returns:** `string` — base64url text.

#### 12. `base64UrlDecode(str)`

Strict base64url decode ? UTF-8. Optional trailing padding accepted; the alphabet is enforced — standard-base64 `+`/`/` and impossible (4n+1) unpadded lengths are rejected rather than silently mangled.

*   **Arguments:** `str` (`string`).
*   **Returns:** `string`.
*   **Throws:** `Error` (`Invalid base64url input`) on invalid input.

#### 13. `hexEncode(str)` / 14. `hexDecode(str)`

Base16: UTF-8 ? lowercase hex; hex ? UTF-8. Decode is strict — odd length or non-hex characters throw `Error` (`Invalid hex input`).

#### 15. `base32Encode(str, { padding = true }?)`

RFC 4648 §6 base32 (`A-Z 2-7`). Padding `=` to the next multiple of 8 on by default; `{ padding: false }` for the unpadded variant. Known vectors (tested): `f` ? `MY======`, `foo` ? `MZXW6===`, `foobar` ? `MZXW6YTBOI======`.

#### 16. `base32Decode(str)`

Strict base32 decode: case-insensitive, optional padding; rejects non-alphabet characters (`0/1/8/9`) and the impossible group sizes 1/3/6 with `Error` (`Invalid base32 input`). Non-zero trailing padding bits are tolerated.

#### 17. `extractRegexAll(str, pattern, flags = "g")`

Every regex match with position and captures — `matchAll` surfaced as data. The `g` flag is forced (`"i"` becomes `"gi"`). Returns `{ matches: [{ match, index, captures?, groups? }], count }`; named groups appear as `groups`, numbered captures as `captures`. An invalid pattern returns `{ matches: [], count: 0, error }` — never a throw (same contract as `searchInFiles`).
