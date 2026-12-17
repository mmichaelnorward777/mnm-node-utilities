# Data Utils (`data-utils.js`)

Deterministic, **zero-dependency**, pure bulk-data shaping — the relational /
grouping middle that `objects-array-utils` lacks. These are the operations an LLM
miscounts past a few dozen rows (criterion ①). No function mutates its input;
non-array inputs are treated as empty (never a throw). `key`/`predicate`
selectors take a **field-name string** (so they cross the MCP JSON wire) or a
function (library use).

## API

1. **`groupBy(arr, key)`** → `{ [keyValue]: [items…] }`, insertion order preserved.
2. **`countBy(arr, key)`** → `{ [keyValue]: count }`.
3. **`aggregate(arr, { by, metrics })`** — `metrics: [{ name, field?, op }]`, `op ∈ sum|avg|min|max|count`. One row per group in first-seen order: `{ <by>, <metricName>… }`.
4. **`join(left, right, on, { type = 'inner' })`** — `on` is a key field or `[leftKey, rightKey]`; merged rows `{ ...left, ...right }`; `"left"` keeps unmatched left rows.
5. **`uniqueBy(arr, key)`** — dedupe keeping first occurrence, order preserved.
6. **`partition(arr, predicate)`** → `[truthy[], falsy[]]` (`predicate` field-name or fn).
7. **`chunk(arr, size)`** — consecutive arrays of at most `size` (clamped ≥1).
8. **`flatten(arr, depth = Infinity)`** — like `Array.flat`.
9. **`pick(obj, keys)`** / **`omit(obj, keys)`** — subset / difference (missing keys ignored).
10. **`renameKeys(obj, mapping)`** — `{ oldKey: newKey }` applied shallowly.
11. **`compact(value, { dropEmpty = false })`** — recursively drop `null`/`undefined` (and, with `dropEmpty`, `""`/`[]`/`{}`). Also a **context-saver**. Returns `undefined` for a pruned scalar so callers remove it.

## MCP tools

`group-by`, `count-by`, `aggregate`, `join`, `unique-by`, `partition`, `chunk`,
`flatten`, `pick`, `omit`, `rename-keys`, `compact` (group `data-utillities`).
**In the default `primary` toolset:** `group-by`, `aggregate`, `join`, `compact`
(the wrong-at-scale picks); the rest via `--toolset all`. All are pure →
annotated `readOnlyHint: true`.

> Deferred from the original #9 sketch: `pivot`/`unpivot` (matrix reshape) — the
> aggregation is covered by `aggregate`; a full pivot is a larger, more ambiguous
> surface best specced separately.
