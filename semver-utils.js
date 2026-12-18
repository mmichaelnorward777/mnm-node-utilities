/**
 * Zero-dependency semantic versioning (semver.org v2.0.0 grammar with
 * node-semver range semantics) — mission #8, 2026-12-18.
 *
 * Range matching and prerelease precedence are a top silent-error zone for
 * models (which operator is inclusive, what `^0.x` means, when a `-beta`
 * counts as satisfying a range). These functions compute it deterministically.
 * Pure: no world access, nothing mutated, never throws — every public entry
 * returns a `{ statusOk, … }` envelope; invalid input yields
 * `{ statusOk:false, message }` (fail-closed: a malformed RANGE is an error,
 * never a silent `false`).
 *
 * Documented deviations from the strict spec (both match node-semver):
 *   - A single optional leading "v" or "=" is accepted on versions and on
 *     comparators (`v1.2.3`, `=1.2.3`).
 *   - Build metadata is parsed and returned but ignored for precedence
 *     (spec §11) — so `1.2.3+a` compares equal to `1.2.3+b`.
 *
 * Prerelease inclusion rule (the part everyone gets wrong): a version that
 * carries a prerelease satisfies a comparator set ONLY if one comparator in
 * that set itself carries a prerelease on the SAME [major, minor, patch]
 * tuple. `1.2.3-beta` satisfies `>=1.2.3-alpha <1.3.0` but not `^1.2.3`;
 * `1.0.0-beta` does not satisfy `*`.
 */
export default function getSemverUtils() {
    // Official semver.org grammar (strict numeric identifiers: no leading
    // zeros), plus the accepted optional "v"/"=" prefix.
    const FULL_RE = /^(?:[v=]?)(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

    const NUMERIC_RE = /^\d+$/;

    const fail = (message) => ({ statusOk: false, message });

    /** Parse prerelease/build dot-lists; numeric identifiers become numbers
     *  (they compare numerically and sort below alphanumeric ones, spec §11). */
    function parseDotList(list) {
        return list.split(".").map((id) => (NUMERIC_RE.test(id) ? Number(id) : id));
    }

    /** Internal strict parse → { major, minor, patch, pre[], build[] } or null. */
    function parseInternal(input) {
        if (typeof input !== "string") {
            if (typeof input === "number" && Number.isFinite(input)) input = String(input);
            else return null;
        }
        const m = FULL_RE.exec(input.trim());
        if (!m) return null;
        return {
            major: Number(m[1]),
            minor: Number(m[2]),
            patch: Number(m[3]),
            pre: m[4] ? parseDotList(m[4]) : [],
            build: m[5] ? m[5].split(".") : [],
        };
    }

    const identStr = (id) => String(id);

    /** Canonical normalized string for a parsed version (no "v", no build). */
    function formatParsed(v, withBuild = false) {
        let s = `${v.major}.${v.minor}.${v.patch}`;
        if (v.pre.length) s += `-${v.pre.map(identStr).join(".")}`;
        if (withBuild && v.build.length) s += `+${v.build.join(".")}`;
        return s;
    }

    /**
     * Spec §11 precedence: numeric major/minor/patch, then a version WITHOUT
     * prerelease outranks one WITH it; prerelease identifiers compare
     * left-to-right — numeric < alphanumeric, numbers by value, strings by
     * ASCII; a longer identifier set outranks its own prefix. Build ignored.
     */
    function compareParsed(a, b) {
        for (const k of ["major", "minor", "patch"]) {
            if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
        }
        if (!a.pre.length && !b.pre.length) return 0;
        if (!a.pre.length) return 1;
        if (!b.pre.length) return -1;
        const n = Math.min(a.pre.length, b.pre.length);
        for (let i = 0; i < n; i++) {
            const ai = a.pre[i], bi = b.pre[i];
            if (ai === bi) continue;
            const an = typeof ai === "number", bn = typeof bi === "number";
            if (an && bn) return ai < bi ? -1 : 1;
            if (an) return -1;               // numeric identifiers always have lower precedence
            if (bn) return 1;
            return ai < bi ? -1 : 1;         // ASCII sort
        }
        return a.pre.length === b.pre.length ? 0 : a.pre.length < b.pre.length ? -1 : 1;
    }

    // ---------------------------------------------------------------- ranges

    const isXToken = (t) => t === undefined || t === "" || t === "*" || t === "x" || t === "X";

    /**
     * Parse one partial version core (the part after any operator):
     *   1 / 1.2 / 1.2.3 / 1.2.x / v1.2.3, with optional -pre / +build on a
     *   fully specified core. Returns { major, minor, patch, pre, build }
     *   where unspecified parts are null; null when malformed.
     */
    function parsePartial(core) {
        const s = core.trim().replace(/^[v=]/, ""); // optional single "v"/"=" prefix
        const m = /^(\d+|x|X|\*)(?:\.(\d+|x|X|\*))?(?:\.(\d+|x|X|\*))?(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(s);
        if (!m) return null;
        const parts = [m[1], m[2], m[3]].map((t) => (isXToken(t) ? null : Number(t)));
        if (parts[0] === null && (parts[1] !== null || parts[2] !== null)) return null; // "x.2" invalid
        if (parts[1] === null && parts[2] !== null) return null;                         // "1.x.3" invalid
        if (parts[2] === null && (m[4] !== undefined || m[5] !== undefined)) return null; // "1.2-beta" invalid
        return { major: parts[0], minor: parts[1], patch: parts[2], pre: m[4] ? parseDotList(m[4]) : [], build: m[5] ? m[5].split(".") : [] };
    }

    const versionOf = (p, defaults = {}) => ({
        major: p.major ?? (defaults.major || 0),
        minor: p.minor ?? (defaults.minor || 0),
        patch: p.patch ?? (defaults.patch || 0),
        pre: p.pre || [],
        build: p.build || [],
    });

    const cmp = (op, v) => ({ op, version: v });

    /**
     * Expand one comparator token ("", ">", ">=", "<", "<=" optional, then a
     * partial, possibly with ^ or ~) into 1–2 concrete comparators
     * { op: "" | ">" | ">=" | "<" | "<=", version }, or [{ any:true }].
     * Returns null on malformed input.
     */
    function expandComparator(token) {
        let t = token.trim();
        if (t === "") return null;
        let tilde = false, caret = false;
        if (t[0] === "~") { tilde = true; t = t.slice(1); }
        else if (t[0] === "^") { caret = true; t = t.slice(1); }
        let op = "";
        const opMatch = /^(>=|<=|>|<|=)/.exec(t);
        if (opMatch) { op = opMatch[1]; t = t.slice(op.length); }

        const p = parsePartial(t);
        if (!p) return null;

        // Tilde: ~M[.m] — allows patch-level changes when minor specified,
        // minor+patch changes when only major specified.
        if (tilde) {
            if (p.major === null) return [{ any: true }];
            const lower = cmp(">=", { major: p.major, minor: p.minor ?? 0, patch: p.patch ?? 0, pre: p.pre, build: [] });
            const upper = p.minor === null
                ? cmp("<", { major: p.major + 1, minor: 0, patch: 0, pre: [0], build: [] })
                : cmp("<", { major: p.major, minor: p.minor + 1, patch: 0, pre: [0], build: [] });
            return [lower, upper];
        }
        // Caret: allows changes that do not modify the left-most non-zero
        // component (major if >0; else minor; else patch).
        if (caret) {
            if (p.major === null) return [{ any: true }];
            const lower = cmp(">=", { major: p.major, minor: p.minor ?? 0, patch: p.patch ?? 0, pre: p.pre, build: [] });
            let upper;
            if (p.major > 0) {
                upper = { major: p.major + 1, minor: 0, patch: 0 };
            } else if (p.minor === null) {           // ^0 → <1.0.0-0
                upper = { major: 1, minor: 0, patch: 0 };
            } else if (p.minor > 0) {                // ^0.m → <0.(m+1).0-0
                upper = { major: 0, minor: p.minor + 1, patch: 0 };
            } else if (p.patch === null) {           // ^0.0(.x) → <0.1.0-0
                upper = { major: 0, minor: 1, patch: 0 };
            } else {                                 // ^0.0.p → <0.0.(p+1)-0
                upper = { major: 0, minor: 0, patch: p.patch + 1 };
            }
            return [lower, cmp("<", { ...upper, pre: [0], build: [] })];
        }

        // Plain comparators with partial versions (node-semver x-range rules).
        const anyMinor = p.minor === null, anyPatch = p.patch === null;
        if (op === "" || op === "=") {
            if (p.major === null) return [{ any: true }];
            if (anyMinor) return [cmp(">=", { major: p.major, minor: 0, patch: 0, pre: [], build: [] }),
                                  cmp("<", { major: p.major + 1, minor: 0, patch: 0, pre: [0], build: [] })];
            if (anyPatch) return [cmp(">=", { major: p.major, minor: p.minor, patch: 0, pre: [], build: [] }),
                                  cmp("<", { major: p.major, minor: p.minor + 1, patch: 0, pre: [0], build: [] })];
            return [cmp("=", { major: p.major, minor: p.minor, patch: p.patch, pre: p.pre, build: p.build })];
        }
        if (op === ">") {
            if (p.major === null) return [{ any: true }];
            if (anyPatch) {
                if (anyMinor) return [cmp(">=", { major: p.major + 1, minor: 0, patch: 0, pre: [], build: [] })];
                return [cmp(">=", { major: p.major, minor: p.minor + 1, patch: 0, pre: [], build: [] })];
            }
            return [cmp(">", { major: p.major, minor: p.minor, patch: p.patch, pre: p.pre, build: [] })];
        }
        if (op === ">=") {
            if (p.major === null) return [{ any: true }];
            return [cmp(">=", versionOf(p))];
        }
        if (op === "<") {
            if (p.major === null) return [cmp("<", { major: 0, minor: 0, patch: 0, pre: [0], build: [] })]; // nothing
            if (anyMinor) return [cmp("<", { major: p.major, minor: 0, patch: 0, pre: [0], build: [] })];
            if (anyPatch) return [cmp("<", { major: p.major, minor: p.minor, patch: 0, pre: [0], build: [] })];
            return [cmp("<", { major: p.major, minor: p.minor, patch: p.patch, pre: p.pre, build: [] })];
        }
        // op === "<="
        if (p.major === null) return [{ any: true }];
        if (anyPatch) {
            if (anyMinor) return [cmp("<", { major: p.major + 1, minor: 0, patch: 0, pre: [0], build: [] })];
            return [cmp("<", { major: p.major, minor: p.minor + 1, patch: 0, pre: [0], build: [] })];
        }
        return [cmp("<=", { major: p.major, minor: p.minor, patch: p.patch, pre: p.pre, build: p.build })];
    }

    /** Parse a full range string → array of comparator sets. null on failure. */
    function parseRange(range) {
        if (typeof range !== "string") return null;
        const sets = [];
        for (const setStr of range.split("||")) {
            const tokens = setStr.trim().split(/\s+/).filter(Boolean);
            const set = [];
            if (tokens.length === 0) { sets.push([{ any: true }]); continue; } // "" == *
            if (tokens.length === 3 && tokens[1] === "-") {
                // Hyphen range: A - B (partial sides get x-range treatment).
                const lo = parsePartial(tokens[0]);
                const hi = parsePartial(tokens[2]);
                if (!lo || !hi) return null;
                if (lo.major === null) return null; // open lower like "- 2.0" invalid
                set.push(cmp(">=", versionOf(lo)));
                if (hi.major !== null) {
                    if (hi.minor === null) set.push(cmp("<", { major: hi.major + 1, minor: 0, patch: 0, pre: [0], build: [] }));
                    else if (hi.patch === null) set.push(cmp("<", { major: hi.major, minor: hi.minor + 1, patch: 0, pre: [0], build: [] }));
                    else set.push(cmp("<=", versionOf(hi)));
                }
                sets.push(set);
                continue;
            }
            for (const tok of tokens) {
                const expanded = expandComparator(tok);
                if (!expanded) return null;
                set.push(...expanded);
            }
            sets.push(set);
        }
        return sets;
    }

    /** node-semver prerelease gate + comparator evaluation for one set. */
    function testSet(version, set) {
        if (version.pre.length) {
            let allowed = false;
            for (const c of set) {
                if (c.any) continue;
                if (c.version.pre.length &&
                    c.version.major === version.major &&
                    c.version.minor === version.minor &&
                    c.version.patch === version.patch) { allowed = true; break; }
            }
            if (!allowed) return false;
        }
        for (const c of set) {
            if (c.any) continue;
            const r = compareParsed(version, c.version);
            let ok;
            switch (c.op) {
                case "": case "=": ok = r === 0; break;
                case ">": ok = r > 0; break;
                case ">=": ok = r >= 0; break;
                case "<": ok = r < 0; break;
                case "<=": ok = r <= 0; break;
                default: ok = false;
            }
            if (!ok) return false;
        }
        return true;
    }

    // ---------------------------------------------------------------- public

    /**
     * parseVersion(input) — strict semver parse (optional leading "v"/"=").
     * → { statusOk:true, version (normalized, no build), raw, major, minor,
     *     patch, prerelease[], build[] } | { statusOk:false, message }.
     */
    function parseVersion(input) {
        const p = parseInternal(input);
        if (!p) return fail(`invalid semver: ${JSON.stringify(input)} (expected MAJOR.MINOR.PATCH[-prerelease][+build], numeric parts without leading zeros)`);
        return {
            statusOk: true,
            version: formatParsed(p),
            raw: String(input).trim(),
            major: p.major, minor: p.minor, patch: p.patch,
            prerelease: p.pre.map(identStr),
            build: p.build,
        };
    }

    /**
     * compareVersions(a, b) — spec §11 precedence (build ignored).
     * → { statusOk:true, result: -1|0|1 }.
     */
    function compareVersions(a, b) {
        const pa = parseInternal(a), pb = parseInternal(b);
        if (!pa || !pb) return fail(`invalid semver input: ${!pa ? JSON.stringify(a) : JSON.stringify(b)}`);
        return { statusOk: true, result: compareParsed(pa, pb) };
    }

    /**
     * satisfiesRange(version, range) — range = comparator sets joined with
     * "||". Supports ^ ~ > >= < <= =, x-ranges (* x X and omitted parts),
     * hyphen ranges "A - B", AND-by-space. Prereleases follow the
     * same-tuple rule from the module header.
     * → { statusOk:true, satisfied:boolean } | { statusOk:false, message }.
     */
    function satisfiesRange(version, range) {
        const v = parseInternal(version);
        if (!v) return fail(`invalid semver: ${JSON.stringify(version)}`);
        const sets = parseRange(range);
        if (!sets) return fail(`invalid range: ${JSON.stringify(range)}`);
        return { statusOk: true, satisfied: sets.some((set) => testSet(v, set)) };
    }

    /**
     * coerceVersion(input) — extract the first version-shaped substring,
     * pad missing components to 0, keep a prerelease ONLY when all three
     * numeric parts were present, drop build metadata.
     * → { statusOk:true, version (normalized), raw } | { statusOk:false }.
     */
    function coerceVersion(input) {
        if (input === null || input === undefined) return fail("coerce needs a string or number");
        const s = String(input);
        const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?/.exec(s);
        if (!m) return fail(`no version-like digits found in ${JSON.stringify(input)}`);
        const full = m[2] !== undefined && m[3] !== undefined;
        const p = {
            major: Number(m[1]),
            minor: m[2] !== undefined ? Number(m[2]) : 0,
            patch: m[3] !== undefined ? Number(m[3]) : 0,
            pre: full && m[4] ? parseDotList(m[4]) : [],
            build: [],
        };
        return { statusOk: true, version: formatParsed(p), raw: s };
    }

    /**
     * incrementVersion(version, release, opts = {}) — node-semver inc
     * semantics. release ∈ major|minor|patch|premajor|preminor|
     * prepatch|prerelease. `opts` may be a bare identifier string (node-semver
     * style) or `{ identifier }`. Rules worth knowing:
     *   - major/minor/patch on a PRERELEASE version drop the prerelease and
     *     do NOT bump (1.2.3-beta → major → 1.0.0).
     *   - premajor/preminor/prepatch reset to the new base + start a fresh
     *     prerelease at [identifier|"pre", 0].
     *   - prerelease on a release bumps patch first (1.2.3 → 1.2.4-pre.0);
     *     on a matching identifier it bumps the trailing number
     *     (1.2.3-beta.1 → 1.2.3-beta.2); on a DIFFERENT identifier it restarts
     *     the counter without touching the base (1.2.3-beta.1, "alpha" →
     *     1.2.3-alpha.0).
     * Build metadata is dropped. → { statusOk:true, version } or fail.
     */
    function incrementVersion(version, release, opts = {}) {
        const identifier = typeof opts === "string" ? opts : (opts && typeof opts === "object" ? opts.identifier : undefined);
        const p = parseInternal(version);
        if (!p) return fail(`invalid semver: ${JSON.stringify(version)}`);
        const RELEASES = ["major", "minor", "patch", "premajor", "preminor", "prepatch", "prerelease"];
        if (!RELEASES.includes(release)) return fail(`release must be one of ${RELEASES.join("|")}`);
        if (identifier !== undefined && !/^[0-9A-Za-z-]+$/.test(identifier)) {
            return fail(`identifier must match [0-9A-Za-z-]+ (got ${JSON.stringify(identifier)})`);
        }
        const out = { ...p, pre: [...p.pre], build: [] };
        const tag = identifier === undefined || identifier === "" ? "pre" : identifier;

        // Faithful port of node-semver's inc("pre"): bump the trailing
        // numeric identifier when there is one, else append 0; when an
        // identifier tag is given, either continue it (same tag) or restart
        // the counter on the new tag.
        const bumpPre = () => {
            const base = 0;
            if (out.pre.length === 0) {
                out.pre = [base];
            } else {
                let i = out.pre.length;
                let bumped = false;
                while (--i >= 0) {
                    if (typeof out.pre[i] === "number") { out.pre[i] += 1; bumped = true; break; }
                }
                if (!bumped) out.pre.push(base);
            }
            if (identifier !== undefined && identifier !== "") {
                const sameFirst = out.pre[0] === tag;
                if (!sameFirst || typeof out.pre[1] !== "number") out.pre = [tag, base];
            }
        };

        switch (release) {
            case "premajor":
                out.major += 1; out.minor = 0; out.patch = 0; out.pre = [];
                bumpPre();
                break;
            case "preminor":
                out.minor += 1; out.patch = 0; out.pre = [];
                bumpPre();
                break;
            case "prepatch":
                out.pre = []; out.patch += 1; bumpPre();
                break;
            case "prerelease":
                if (out.pre.length === 0) out.patch += 1;
                bumpPre();
                break;
            case "patch":
                if (out.pre.length === 0) out.patch += 1;
                out.pre = [];
                break;
            case "minor":
                if (out.pre.length === 0) out.minor += 1;
                out.patch = 0; out.pre = [];
                break;
            case "major":
                if (out.pre.length === 0) out.major += 1;
                out.minor = 0; out.patch = 0; out.pre = [];
                break;
        }
        return { statusOk: true, version: formatParsed(out) };
    }

    return { parseVersion, compareVersions, satisfiesRange, coerceVersion, incrementVersion };
}
