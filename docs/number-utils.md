# Number Utils (`number-utils.js`)

Locale-aware number formatting/parsing on the core `Intl.NumberFormat` —
**zero dependencies**, never throws. Every result is a `{ statusOk, … }`
envelope (the contract shared with `semver-utils`/`date-utils`): invalid
values/options are `statusOk:false` with a `message`, never a silent wrong
answer. `getUtilities()` exposes both functions; the MCP server registers
them under group `number-utillities` (`format-number` is in the default
primary set — Intl separator/currency rules are a classic model error zone).

## API

### 1. `formatNumber(value, options?)`
`value` is a finite number or numeric string (`{ statusOk:false, message }`
otherwise). Options pass through to `Intl.NumberFormat`:
`locale` (default `"en-US"`), `style` (`decimal|percent|currency|unit`),
`currency` (ISO-4217, for `style:"currency"`), `unit` (for `style:"unit"`),
`unitDisplay`, `notation` (`standard|scientific|engineering|compact`),
`compactDisplay`, `signDisplay`, `useGrouping`, `minimumIntegerDigits`,
`minimumFractionDigits`, `maximumFractionDigits`.
Returns `{ statusOk:true, formatted, number, locale }`; bad options/locales
are caught → `statusOk:false`.

```js
formatNumber(1234.567, { locale: "de-DE" })                    // "1.234,567"
formatNumber(0.256, { style: "percent", maximumFractionDigits: 1 }) // "25.6%"
formatNumber(15000, { notation: "compact" })                   // "15K"
```

### 2. `parseNumber(value, { locale = "en-US" }?)`
The inverse of the decimal style: strips the locale's group separator, maps
its decimal separator to `.`, accepts an ASCII sign, `U+2212` MINUS SIGN,
and scientific notation. **Rejected, never misread:** percent/currency text,
non-ASCII digit systems, empty/garbage strings. A `number` input passes
through (finite only). Returns `{ statusOk:true, number, locale }`.
Lenient by design: a literal `.` is also accepted as decimal separator in
any locale (the two are ambiguous; documented).

```js
parseNumber("1,234.56")                          // { statusOk:true, number: 1234.56 }
parseNumber("1.234,56", { locale: "de-DE" })     // 1234.56
parseNumber("25%")                               // statusOk:false — styles not parsed
```
