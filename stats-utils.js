/**
 * Deterministic statistics (zero-dependency, plain `Math`).
 *
 * An LLM will mis-sum, mis-percentile, and mis-regress reliably at scale —
 * this is criterion-① work (gets it wrong unaided). Every function is a pure
 * function of its inputs: no world access, no randomness. Conventions are pinned
 * below and covered by tests so results are reproducible:
 *   - Input is coerced to numbers; non-finite values (NaN/±Infinity/null/
 *     undefined/non-numeric strings) are FILTERED OUT before computing.
 *   - Empty-after-filtering input → a documented "empty" result (nulls / []),
 *     never a throw and never a NaN that leaks out.
 *   - median / percentile: linear interpolation between closest ranks
 *     (R-7 / Excel PERCENTILE.INC / NumPy default) — one shared code path.
 *   - variance / stdDev: POPULATION (÷n) by default; sample (÷(n-1)) on request.
 *   - min/max computed in a loop (never spread) so large arrays are safe.
 */
export default function getStatsUtils() {
    // null/undefined/empty-string/boolean are treated as NON-numeric and dropped
    // BEFORE Number() coercion (otherwise Number(null)===0 / Number('')===0 would
    // leak a spurious 0 through the finite filter).
    const isNumericish = (v) =>
        v !== null && v !== undefined && v !== "" && typeof v !== "boolean";
    const toNumbers = (arr) =>
        (Array.isArray(arr) ? arr : [])
            .filter(isNumericish)
            .map((v) => (typeof v === "number" ? v : Number(v)))
            .filter((n) => Number.isFinite(n));

    const minMax = (nums) => {
        let lo = Infinity, hi = -Infinity;
        for (const v of nums) { if (v < lo) lo = v; if (v > hi) hi = v; }
        return { lo, hi };
    };

    // Shared R-7 quantile on a SORTED, non-empty array. q in [0,1].
    function quantileSorted(sorted, q) {
        const n = sorted.length;
        if (n === 0) return null;
        if (n === 1) return sorted[0];
        const pos = (n - 1) * q;
        const base = Math.floor(pos);
        const rest = pos - base;
        return base + 1 < n ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
    }

    /**
     * Full descriptive statistics. { sample: true } switches variance/stdDev to
     * the sample (n-1) divisor. Empty input returns nulls/[] (no throw).
     */
    function statistics(arr, { sample = false } = {}) {
        const nums = toNumbers(arr);
        const n = nums.length;
        if (n === 0) {
            return { count: 0, min: null, max: null, mean: null, median: null, mode: [], variance: null, stdDev: null, sample };
        }
        let sum = 0;
        const { lo, hi } = minMax(nums);
        for (const v of nums) sum += v;
        const mean = sum / n;
        const sorted = [...nums].sort((a, b) => a - b);
        const median = quantileSorted(sorted, 0.5);
        const divisor = sample && n > 1 ? n - 1 : n;
        let ss = 0;
        for (const v of nums) ss += (v - mean) ** 2;
        const variance = ss / divisor;
        const stdDev = Math.sqrt(variance);
        const freq = new Map();
        for (const v of nums) freq.set(v, (freq.get(v) || 0) + 1);
        let maxFreq = 0;
        for (const c of freq.values()) if (c > maxFreq) maxFreq = c;
        // Conventional "no mode" when every value is equally frequent (all 1s).
        const mode = maxFreq === 1 ? [] : [...freq.entries()].filter(([, c]) => c === maxFreq).map(([v]) => v);
        return { count: n, min: lo, max: hi, mean, median, mode, variance, stdDev, sample };
    }

    /** Percentile p (0–100), linear interpolation. null on empty input. */
    function percentile(arr, p) {
        const nums = toNumbers(arr);
        if (nums.length === 0) return null;
        const pp = Math.min(100, Math.max(0, Number(p) || 0));
        const sorted = [...nums].sort((a, b) => a - b);
        return quantileSorted(sorted, pp / 100);
    }

    function normalizePairs(data) {
        const out = [];
        if (!Array.isArray(data)) return out;
        data.forEach((item, i) => {
            let x, y;
            if (Array.isArray(item)) {
                if (!isNumericish(item[0]) || !isNumericish(item[1])) return;
                x = Number(item[0]); y = Number(item[1]);
            } else if (item && typeof item === "object") {
                if (!isNumericish(item.x) || !isNumericish(item.y)) return;
                x = Number(item.x); y = Number(item.y);
            } else if (isNumericish(item)) {
                x = i; y = Number(item);
            } else {
                return;
            }
            if (Number.isFinite(x) && Number.isFinite(y)) out.push([x, y]);
        });
        return out;
    }

    /**
     * Ordinary least-squares fit. Accepts [[x,y],…], [{x,y},…], or plain
     * y-values (x = index). Returns { n, slope, intercept, r2 }; nulls when the
     * fit is undefined (<2 points or all x equal).
     */
    function linearRegression(data) {
        const pairs = normalizePairs(data);
        const n = pairs.length;
        if (n < 2) return { n, slope: null, intercept: null, r2: null };
        let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
        for (const [x, y] of pairs) { sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; }
        const denom = n * sxx - sx * sx;
        if (denom === 0) return { n, slope: null, intercept: null, r2: null };
        const slope = (n * sxy - sx * sy) / denom;
        const intercept = (sy - slope * sx) / n;
        const rDen = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
        const r = rDen === 0 ? 0 : (n * sxy - sx * sy) / rDen;
        return { n, slope, intercept, r2: r * r };
    }

    /**
     * Moving average. align "trailing" (default) or "centered". Non-numeric
     * entries become null and null out any window that contains them; windows
     * reaching past the array edges are null. Output length == input length.
     */
    function movingAverage(arr, { window = 3, align = "trailing" } = {}) {
        const src = (Array.isArray(arr) ? arr : []).map((v) =>
            isNumericish(v) && Number.isFinite(Number(v)) ? Number(v) : null
        );
        const n = src.length;
        const w = Math.max(1, Math.floor(window) || 1);
        const out = new Array(n).fill(null);
        for (let i = 0; i < n; i++) {
            let lo, hi;
            if (align === "centered") { const half = Math.floor(w / 2); lo = i - half; hi = lo + w - 1; }
            else { hi = i; lo = i - w + 1; }
            if (lo < 0 || hi > n - 1) { out[i] = null; continue; }
            let s = 0, bad = false;
            for (let k = lo; k <= hi; k++) { if (src[k] === null) { bad = true; break; } s += src[k]; }
            out[i] = bad ? null : s / w;
        }
        return out;
    }

    /** Shannon entropy in bits per symbol over Unicode code points. "" → 0. */
    function shannonEntropy(str) {
        const s = String(str ?? "");
        const n = s.length;
        if (n === 0) return 0;
        const freq = new Map();
        for (const ch of s) freq.set(ch, (freq.get(ch) || 0) + 1);
        let h = 0;
        for (const c of freq.values()) { const p = c / n; h -= p * Math.log2(p); }
        return h;
    }

    /**
     * Equal-width histogram. binCount defaults to ceil(sqrt(n)). When all values
     * are equal, a single unit-wide bin holds them. Max value falls in the last
     * bin (inclusive upper edge). Returns { bins, edges, width, count }.
     */
    function histogramBins(arr, { binCount } = {}) {
        const nums = toNumbers(arr);
        const n = nums.length;
        if (n === 0) return { bins: [], edges: [], width: 0, count: 0 };
        const { lo, hi } = minMax(nums);
        const k = Math.max(1, Math.floor(binCount ?? Math.ceil(Math.sqrt(n))) || 1);
        const width = hi === lo ? 1 : (hi - lo) / k;
        const edges = [];
        for (let i = 0; i <= k; i++) edges.push(lo + i * width);
        const bins = [];
        for (let i = 0; i < k; i++) bins.push({ lower: edges[i], upper: edges[i + 1], count: 0 });
        for (const v of nums) {
            let idx = Math.floor((v - lo) / width);
            if (idx < 0) idx = 0; if (idx >= k) idx = k - 1;
            bins[idx].count++;
        }
        return { bins, edges, width, count: n };
    }

    const resolveGetter = (sel) =>
        typeof sel === "function" ? sel : typeof sel === "string" ? (o) => o[sel] : null;

    function toEpoch(v) {
        if (typeof v === "number" && Number.isFinite(v)) return v;
        if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : null; }
        if (typeof v === "string") { const t = Date.parse(v); return Number.isFinite(t) ? t : null; }
        return null;
    }

    /**
     * Group items into fixed-size epoch-ms buckets. `time` is a field name (or
     * fn) resolving to a Date/epoch/string; `value` is a field name (or fn) to
     * sum — when omitted each item counts 1 (sum === count). Unparseable-time
     * items are skipped and counted. Buckets are returned ascending.
     */
    function bucketTimeSeries(items, { time = "timestamp", value = null, bucketMs = 86400000 } = {}) {
        const arr = Array.isArray(items) ? items : [];
        const getT = resolveGetter(time);
        const getV = value === null || value === undefined ? null : resolveGetter(value);
        const size = Math.max(1, Math.floor(bucketMs) || 1);
        const buckets = new Map();
        let skipped = 0;
        for (const it of arr) {
            const t = toEpoch(getT ? getT(it) : it);
            if (t === null) { skipped++; continue; }
            const start = Math.floor(t / size) * size;
            let val = 1;
            if (getV) { const raw = Number(getV(it)); val = Number.isFinite(raw) ? raw : 0; }
            const cur = buckets.get(start) || { sum: 0, count: 0 };
            cur.sum += val; cur.count += 1;
            buckets.set(start, cur);
        }
        const out = [...buckets.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([start, { sum, count }]) => ({ bucketStart: start, bucketEnd: start + size, count, sum }));
        return { buckets: out, bucketMs: size, skipped };
    }

    return {
        statistics,
        percentile,
        linearRegression,
        movingAverage,
        shannonEntropy,
        histogramBins,
        bucketTimeSeries,
    };
}
