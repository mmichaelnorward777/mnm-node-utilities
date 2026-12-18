# Color Utils (`color-utils.js`)

Color conversion + WCAG contrast — **zero dependencies**, never throws;
`{ statusOk, … }` envelopes. Parses hex (`#RGB`/`#RGBA`/`#RRGGBB`/`#RRGGBBAA`,
`#` optional), `rgb()`/`rgba()` and `hsl()`/`hsla()` in both the legacy comma
form and the modern space form (`rgb(1 2 3 / 50%)`), with number or
percentage channels. `getUtilities()` exposes both functions; the MCP server
registers them under group `color-utillities` (`contrast-ratio` is primary —
exact luminance math + threshold boundaries are not reliably computable).

## API

### 1. `colorConvert(color)`
`{ statusOk:true, rgb:{r,g,b,a}, hsl:{h,s,l}, hex, css:{hex,rgb,hsl} }`.
`r/g/b` rounded 0–255, `a` rounded 2 dp (hex8 re-renders from the raw alpha,
so `#11223344` round-trips). `hex` is 6-digit, with the alpha byte appended
only when `a < 1`. Out-of-range channels **clamp** (`rgb(300,0,0)` → `#ff0000`).
Garbage/wrong-length/trailing-comma-legacy forms → `statusOk:false` +
`message`, never a throw. Note: CSS **named** colors are not parsed (hex and
functional forms only).

### 2. `contrastRatio(foreground, background)`
WCAG 2.x: `(L1 + 0.05) / (L2 + 0.05)`, relative luminance on sRGB-linearized
channels. Returns `{ statusOk:true, ratio (2 dp), luminance:{foreground,background} (4 dp), wcag:{AA_normal(≥4.5), AA_large(≥3), AAA_normal(≥7), AAA_large(≥4.5)} }`.
Known vectors (tested): black/white = 21; `#767676` on white = **4.54**
(the canonical AA boundary); `#777777` on white = 4.48 (fails AA normal,
passes AA large). Order-insensitive.
