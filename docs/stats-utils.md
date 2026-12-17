# Stats Utils (`stats-utils.js`)

Deterministic statistics — **zero-dependency** (plain `Math`), pure functions, no
world access. This is the library's "an LLM miscomputes this unaided" surface:
sums, percentiles, regression, entropy. `getUtilities()` exposes every function
directly; the MCP server registers them under group `stats-utillities`.

## Conventions (pinned + tested)

- **Coercion:** numeric values are accepted as numbers *or numeric strings*;
  `null`, `undefined`, empty string, booleans, and non-numeric strings are
  **dropped** before any computation (so `Number(null)===0` can never leak a
  spurious `0`).
- **Empty-after-filtering → nulls/`[]`**, never a throw, never a leaked `NaN`.
- **median / percentile** use linear interpolation between closest ranks
  (R-7 = Excel `PERCENTILE.INC` = NumPy default) — one shared code path.
- **variance / stdDev** are **population** (÷n) by default; `statistics(arr, { sample: true })`
  switches to the sample divisor (÷(n-1)).
- **min/max** are computed in a loop (never `Math.min(...arr)`), so large inputs
  can't blow the call stack.

## API

### 1. `statistics(values, { sample = false }?)`
`{ count, min, max, mean, median, mode[], variance, stdDev, sample }`. `mode` is
every value sharing the highest frequency; `[]` when all values appear once (no
mode); a single value when all inputs are equal.

### 2. `percentile(values, p)`
Percentile `p` (0–100), linear interpolation. `null` on empty input.

### 3. `linearRegression(data)`
OLS fit from `[[x,y],…]`, `[{x,y},…]`, or plain y-values (x = index).
`{ n, slope, intercept, r2 }`; the three fit fields are `null` when undefined
(<2 points, or all `x` equal).

### 4. `movingAverage(values, { window = 3, align = 'trailing' }?)`
Output length equals input. `align` `"trailing"` (default) or `"centered"`.
Windows reaching past an edge, or containing a non-numeric entry, are `null`.

### 5. `shannonEntropy(str)`
Shannon entropy in **bits per symbol** over Unicode code points — a deterministic
"randomness / secret / compressed" signal. `"aaaa"` → `0`, `"ab"` → `1`,
`"abcd"` → `2`, `""` → `0`.

### 6. `histogramBins(values, { binCount }?)`
Equal-width histogram. `binCount` defaults to `ceil(sqrt(n))`; all-equal values
collapse into one unit-wide bin; the max value lands in the last (inclusive) bin.
`{ bins: [{ lower, upper, count }], edges, width, count }`.

### 7. `bucketTimeSeries(items, { time = 'timestamp', value?, bucketMs = 86400000 }?)`
Group items into fixed-size epoch-ms buckets. `time`/`value` are field names (or
functions in library use; the MCP tool takes field-name strings). `value`
resolved to a number is summed; when omitted each item counts `1` (`sum===count`).
Items whose time can't be parsed are skipped and counted. Returns
`{ buckets: [{ bucketStart, bucketEnd, count, sum }], bucketMs, skipped }`
ascending by start.

## MCP tools

`statistics`, `percentile`, `linear-regression`, `moving-average`,
`shannon-entropy`, `histogram-bins`, `bucket-time-series` (group
`stats-utillities`). **In the default `primary` toolset:** `statistics` and
`shannon-entropy` (the two an agent most reliably gets wrong); the rest are
available via `--toolset all`. All are annotated `readOnlyHint: true` (pure
compute) by the [tool-annotations table](../mcp/tools/tool-annotations.js).
