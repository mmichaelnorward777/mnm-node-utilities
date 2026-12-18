# Semver Utils (`semver-utils.js`)

Zero-dependency **semantic versioning** — semver.org v2.0.0 grammar with
node-semver range semantics (mission #8, 2026-12-18). Range matching and
prerelease precedence are a top silent-error zone (which bound is inclusive,
what `^0.x` means, when a `-beta` satisfies a range); these functions compute it
deterministically. Pure, nothing mutated, **never throws** — every function
returns a `{ statusOk, … }` envelope and invalid input yields
`{ statusOk: false, message }`.

**Shared contracts (all functions):**

- A single optional leading `v` or `=` is accepted (`v1.2.3`, `=1.2.3`);
  normalized output never carries it.
- Numeric identifiers must not have leading zeros (strict spec); alphanumeric
  identifiers like `0a` are fine.
- **Build metadata is parsed but ignored for precedence** (spec §11) —
  `1.2.3+a` compares equal to `1.2.3+b`, and `=1.2.3` matches `1.2.3+meta`.
- **Prerelease inclusion rule** (the part everyone gets wrong): a version
  carrying a prerelease satisfies a comparator set **only** if one comparator
  in that set itself carries a prerelease on the **same `[major, minor, patch]`
  tuple**. `1.2.3-beta` satisfies `>=1.2.3-alpha <1.3.0` but **not** `^1.2.3`;
  `1.0.0-beta` does **not** satisfy `*`.
- A malformed **range** is an error envelope (`statusOk: false`), never a
  silent `satisfied: false` — fail-closed.

## API

1. **`parseVersion(input)`** → `{ statusOk, version (normalized, no build), raw, major, minor, patch, prerelease: [strings], build: [strings] }`. Prerelease identifiers are returned as strings (wire-safe).
2. **`compareVersions(a, b)`** → `{ statusOk, result: -1|0|1 }` — canonical spec §11 precedence: numeric core; release outranks its prereleases; prerelease identifiers compared left-to-right (numeric < alphanumeric, numbers by value, strings by ASCII; a longer identifier set outranks its own prefix).
3. **`satisfiesRange(version, range)`** → `{ statusOk, satisfied }`. Range grammar: comparators `^ ~ > >= < <= =` (also `v`-prefixed), **x-ranges** (`*`, `x`, `X`, and omitted parts), **AND-by-space**, **union with `||`**, **hyphen ranges** `A - B`. Partial versions follow node-semver substitution rules (`>1.2` → `>=1.3.0`, `<=1.2` → `<1.3.0-0`, `=1.2.x` → `>=1.2.0 <1.3.0-0`, …). Caret follows the left-most-non-zero rule (`^0.2.3` → `>=0.2.3 <0.3.0-0`, `^0.0.3` → `>=0.0.3 <0.0.4-0`, `^0.x` → `>=0.0.0 <1.0.0-0`); tilde allows the last specified part (`~1` → `>=1.0.0 <2.0.0-0`).
4. **`coerceVersion(input)`** → `{ statusOk, version, raw }` — extracts the first version-shaped substring from arbitrary text, pads missing components to 0. A prerelease is kept only when all three numeric parts are present; build metadata dropped. `coerceVersion("v2")` → `2.0.0`; `"release v1.2"` → `1.2.0`; `"2.2.3-rc.2"` → `2.2.3-rc.2`.
5. **`incrementVersion(version, release, opts = {})`** → `{ statusOk, version }` — node-semver `inc` semantics. `release ∈ major|minor|patch|premajor|preminor|prepatch|prerelease`; `opts` is a bare identifier string (node-semver style) or `{ identifier }`. Rules worth knowing:
   - `major`/`minor`/`patch` on a **prerelease** version drop the prerelease **without** bumping (`1.2.3-beta → major → 1.0.0`).
   - `premajor`/`preminor`/`prepatch` reset to the new base and start a fresh prerelease at `[identifier|"pre", 0]`.
   - `prerelease` on a release bumps patch first (`1.2.3 → 1.2.4-beta.0` with identifier `beta`); a matching identifier bumps the trailing number (`1.2.3-beta.1 → 1.2.3-beta.2`); a different identifier restarts the counter without touching the base (`1.2.3-beta.1`, `"alpha"` → `1.2.3-alpha.0`).
   - Build metadata is dropped.

## MCP tools

`parse-version`, `compare-versions`, `satisfies-range`, `coerce-version`,
`increment-version` (group `semver-utillities`). **In the default `primary`
toolset:** `compare-versions`, `satisfies-range` (the two silent-error picks);
the rest via `--toolset all`. All are pure → annotated `readOnlyHint: true`
via the central table's default.
