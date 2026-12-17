/**
 * Deterministic data-shaping (zero-dependency). The missing middle of
 * objects-array-utils: grouping, joining, deduping, pruning — the bulk-data
 * operations an LLM gets wrong past a few dozen rows (criterion ①). Every
 * function is pure (no world access); none mutate their inputs.
 *
 * `key` selectors accept a field-name string (so they cross the MCP JSON wire)
 * or a function (library use). A missing/unreadable key groups under the string
 * "undefined" the same way `Object.keys` would surface it.
 */
export default function getDataUtils() {
    const getter = (sel) =>
        typeof sel === "function" ? sel : (o) => (o == null ? undefined : o[sel]);

    const keyOf = (sel) => {
        const g = typeof sel === "function" ? sel : getter(sel);
        return (o) => String(g(o));
    };

    /** groupBy(arr, key) → { [keyValue]: [items…] }, insertion order preserved. */
    function groupBy(arr, key) {
        const groups = {};
        const k = keyOf(key);
        for (const item of Array.isArray(arr) ? arr : []) {
            const g = k(item);
            (groups[g] || (groups[g] = [])).push(item);
        }
        return groups;
    }

    /** countBy(arr, key) → { [keyValue]: count }. */
    function countBy(arr, key) {
        const k = keyOf(key);
        const counts = {};
        for (const item of Array.isArray(arr) ? arr : []) {
            const g = k(item);
            counts[g] = (counts[g] || 0) + 1;
        }
        return counts;
    }

    const OPS = {
        sum: (a) => a.reduce((s, v) => s + (Number(v) || 0), 0),
        avg: (a) => (a.length ? a.reduce((s, v) => s + (Number(v) || 0), 0) / a.length : null),
        min: (a) => (a.length ? Math.min(...a.map(Number)) : null),
        max: (a) => (a.length ? Math.max(...a.map(Number)) : null),
        count: (a) => a.length,
    };

    /**
     * aggregate(arr, { by, metrics }) — group by `by` (field/fn) and reduce each
     * `metrics: [{ name, field?, op }]` (op ∈ sum|avg|min|max|count). Returns an
     * array of { <byKey>, <metricName>… } in first-seen group order.
     */
    function aggregate(arr, { by, metrics = [] } = {}) {
        const groups = groupBy(arr, by);
        const out = [];
        for (const [g, items] of Object.entries(groups)) {
            const row = { [by]: g };
            for (const m of metrics) {
                if (m.op === "count" || !m.field) {
                    row[m.name] = m.op === "count" ? items.length : null;
                    if (m.op !== "count") {
                        const g2 = getter(m.field);
                        const nums = items.map(g2).filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
                        row[m.name] = (OPS[m.op] || OPS.count)(nums);
                    }
                } else {
                    const g2 = getter(m.field);
                    const nums = items.map(g2).filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
                    row[m.name] = (OPS[m.op] || OPS.count)(nums);
                }
            }
            out.push(row);
        }
        return out;
    }

    /**
     * join(left, right, on, { type = 'inner' }) — relational join. `on` is a key
     * field name (same in both) or [leftKey, rightKey]. type 'inner'|'left'.
     * Merged rows are { ...leftRow, ...rightRow }.
     */
    function join(left, right, on, { type = "inner" } = {}) {
        const [lk, rk] = Array.isArray(on) ? on : [on, on];
        const rightByKey = new Map();
        for (const r of Array.isArray(right) ? right : []) {
            const g = String(getter(rk)(r));
            const list = rightByKey.get(g) || [];
            list.push(r); rightByKey.set(g, list);
        }
        const out = [];
        for (const l of Array.isArray(left) ? left : []) {
            const g = String(getter(lk)(l));
            const matches = rightByKey.get(g);
            if (matches && matches.length) {
                for (const r of matches) out.push({ ...l, ...r });
            } else if (type === "left") {
                out.push({ ...l });
            }
        }
        return out;
    }

    /** uniqueBy(arr, key) → dedupe keeping first occurrence, order preserved. */
    function uniqueBy(arr, key) {
        const k = keyOf(key);
        const seen = new Set();
        const out = [];
        for (const item of Array.isArray(arr) ? arr : []) {
            const g = k(item);
            if (!seen.has(g)) { seen.add(g); out.push(item); }
        }
        return out;
    }

    /** partition(arr, predicate) → [truthy[], falsy[]]. predicate: field/fn. */
    function partition(arr, predicate) {
        const p = typeof predicate === "function" ? predicate : getter(predicate);
        const yes = [], no = [];
        for (const item of Array.isArray(arr) ? arr : []) (p(item) ? yes : no).push(item);
        return [yes, no];
    }

    /** chunk(arr, size) → array of arrays of at most `size` (size ≥ 1). */
    function chunk(arr, size) {
        const n = Math.max(1, Math.floor(size) || 1);
        const a = Array.isArray(arr) ? arr : [];
        const out = [];
        for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
        return out;
    }

    /** flatten(arr, depth = Infinity) → flattened copy (like Array.flat). */
    function flatten(arr, depth = Infinity) {
        return (Array.isArray(arr) ? arr : []).flat(depth === null || depth === undefined ? Infinity : depth);
    }

    /** pick(obj, keys) → new object with only the listed keys present. */
    function pick(obj, keys) {
        const out = {};
        if (obj && typeof obj === "object") for (const k of Array.isArray(keys) ? keys : []) {
            if (k in obj) out[k] = obj[k];
        }
        return out;
    }

    /** omit(obj, keys) → shallow copy without the listed keys. */
    function omit(obj, keys) {
        const drop = new Set(Array.isArray(keys) ? keys : []);
        const out = {};
        if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) {
            if (!drop.has(k)) out[k] = v;
        }
        return out;
    }

    /** renameKeys(obj, mapping) → shallow copy applying { oldKey: newKey }. */
    function renameKeys(obj, mapping) {
        const map = mapping && typeof mapping === "object" ? mapping : {};
        const out = {};
        if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) {
            out[map[k] !== undefined ? map[k] : k] = v;
        }
        return out;
    }

    /**
     * compact(value) → recursively drop null/undefined (and, when dropEmpty,
     * "" / [] / {}). Returns undefined for a dropped null/undefined so callers
     * (object properties, array slots) remove it.
     */
    function compact(value, { dropEmpty = false } = {}) {
        const isEmpty = (v) =>
            v === "" ||
            (Array.isArray(v) && v.length === 0) ||
            (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);
        if (value === null || value === undefined) return undefined;
        if (Array.isArray(value)) {
            return value
                .map((v) => compact(v, { dropEmpty }))
                .filter((v) => v !== undefined && !(dropEmpty && isEmpty(v)));
        }
        if (typeof value === "object") {
            const out = {};
            for (const [k, v] of Object.entries(value)) {
                const c = compact(v, { dropEmpty });
                if (c === undefined) continue;
                if (dropEmpty && isEmpty(c)) continue;
                out[k] = c;
            }
            return out;
        }
        return value;
    }

    return {
        groupBy,
        countBy,
        aggregate,
        join,
        uniqueBy,
        partition,
        chunk,
        flatten,
        pick,
        omit,
        renameKeys,
        compact,
    };
}
