import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({});

const { statistics, percentile, linearRegression, movingAverage, shannonEntropy, histogramBins, bucketTimeSeries } = utils;

// Helpers --------------------------------------------------------------
function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}
function assertClose(actual, expected, msg = "", eps = 1e-9) {
    if (typeof actual !== "number" || Math.abs(actual - expected) > eps) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ~${expected} but got ${actual}`);
    }
}
function assertTrue(val, msg = "") {
    if (!val) throw new Error(`${msg ? msg + ": " : ""}Expected truthy but got ${val}`);
}

runner.describe('Stats Utils', () => {

    // --- statistics ---
    runner.it('statistics: known values + population variance', () => {
        const r = statistics([1, 2, 3, 4, 5]);
        assertEqual(r.count, 5); assertEqual(r.min, 1); assertEqual(r.max, 5);
        assertClose(r.mean, 3); assertClose(r.median, 3);
        assertClose(r.variance, 2); assertClose(r.stdDev, Math.SQRT2);
        assertEqual(r.mode, []); assertEqual(r.sample, false);
    });

    runner.it('statistics: even count → interpolated median 2.5, no mode', () => {
        const r = statistics([1, 2, 3, 4]);
        assertClose(r.median, 2.5); assertClose(r.mean, 2.5); assertEqual(r.mode, []);
    });

    runner.it('statistics: mode is the most-frequent value', () => {
        const r = statistics([2, 2, 3]);
        assertEqual(r.mode, [2]);
        const r2 = statistics([1, 1, 2, 2]); // tie across two modes
        assertEqual(r2.mode.sort((a, b) => a - b), [1, 2]);
    });

    runner.it('statistics: single repeated value → mode is that value', () => {
        assertEqual(statistics([5, 5, 5]).mode, [5]);
    });

    runner.it('statistics: sample (n-1) variance', () => {
        const r = statistics([1, 2, 3, 4, 5], { sample: true });
        assertClose(r.variance, 2.5); assertClose(r.stdDev, Math.sqrt(2.5)); assertEqual(r.sample, true);
    });

    runner.it('statistics: empty → nulls, no throw', () => {
        const r = statistics([]);
        assertEqual(r.count, 0); assertEqual(r.mean, null); assertEqual(r.median, null);
        assertEqual(r.variance, null); assertEqual(r.mode, []);
    });

    runner.it('statistics: coerces + filters non-finite entries', () => {
        const r = statistics([1, '2', NaN, 'x', null, undefined, 3]);
        assertEqual(r.count, 3); assertClose(r.mean, 2);
    });

    // --- percentile ---
    runner.it('percentile: R-7 interpolation', () => {
        assertClose(percentile([1, 2, 3, 4], 50), 2.5);
        assertClose(percentile([1, 2, 3, 4], 25), 1.75);
        assertEqual(percentile([1, 2, 3, 4], 0), 1);
        assertEqual(percentile([1, 2, 3, 4], 100), 4);
        assertEqual(percentile([7], 50), 7);
        assertEqual(percentile([], 50), null);
    });

    // --- linearRegression ---
    runner.it('linearRegression: perfect fit on [x,y] pairs', () => {
        const r = linearRegression([[1, 3], [2, 5], [3, 7]]);
        assertClose(r.slope, 2); assertClose(r.intercept, 1); assertClose(r.r2, 1); assertEqual(r.n, 3);
    });

    runner.it('linearRegression: y-values get index x', () => {
        const r = linearRegression([3, 5, 7]); // x=0,1,2 → y=2x+3
        assertClose(r.slope, 2); assertClose(r.intercept, 3); assertClose(r.r2, 1);
    });

    runner.it('linearRegression: {x,y} objects', () => {
        const r = linearRegression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
        assertClose(r.slope, 2); assertClose(r.intercept, 1);
    });

    runner.it('linearRegression: undefined fits → nulls', () => {
        assertEqual(linearRegression([[1, 5], [1, 5], [1, 5]]), { n: 3, slope: null, intercept: null, r2: null });
        assertEqual(linearRegression([[1, 2]]), { n: 1, slope: null, intercept: null, r2: null });
    });

    // --- movingAverage ---
    runner.it('movingAverage: trailing, edge windows null', () => {
        assertEqual(movingAverage([1, 2, 3, 4, 5], { window: 3 }), [null, null, 2, 3, 4]);
    });

    runner.it('movingAverage: centered', () => {
        assertEqual(movingAverage([1, 2, 3, 4, 5], { window: 3, align: "centered" }), [null, 2, 3, 4, null]);
    });

    runner.it('movingAverage: window 1 is identity; non-numeric nulls a window', () => {
        assertEqual(movingAverage([1, 2, 3], { window: 1 }), [1, 2, 3]);
        assertEqual(movingAverage([1, 'x', 3], { window: 1 }), [1, null, 3]);
        assertEqual(movingAverage([1, 'x', 3], { window: 2 }), [null, null, null]);
    });

    // --- shannonEntropy ---
    runner.it('shannonEntropy: known bit values', () => {
        assertClose(shannonEntropy("aaaa"), 0);
        assertClose(shannonEntropy("ab"), 1);
        assertClose(shannonEntropy("abcd"), 2);
        assertClose(shannonEntropy("aabb"), 1);
        assertEqual(shannonEntropy(""), 0);
    });

    // --- histogramBins ---
    runner.it('histogramBins: equal-width bins over a range', () => {
        const r = histogramBins([1, 2, 3, 4, 5, 6], { binCount: 3 });
        assertEqual(r.bins.map((b) => b.count), [2, 2, 2]);
        assertEqual(r.edges.length, 4);
        assertEqual(r.count, 6);
    });

    runner.it('histogramBins: all-equal → single unit-wide bin', () => {
        const r = histogramBins([5, 5, 5]);
        assertEqual(r.width, 1);
        assertEqual(r.bins[0].count, 3);
        assertEqual(r.count, 3);
    });

    runner.it('histogramBins: empty', () => {
        assertEqual(histogramBins([]), { bins: [], edges: [], width: 0, count: 0 });
    });

    // --- bucketTimeSeries ---
    runner.it('bucketTimeSeries: day buckets sum the value field', () => {
        const DAY = 86400000;
        const r = bucketTimeSeries(
            [{ t: 0, v: 1 }, { t: 10, v: 2 }, { t: DAY, v: 5 }],
            { time: "t", value: "v", bucketMs: DAY }
        );
        assertEqual(r.buckets.length, 2);
        assertEqual(r.buckets[0], { bucketStart: 0, bucketEnd: DAY, count: 2, sum: 3 });
        assertEqual(r.buckets[1], { bucketStart: DAY, bucketEnd: 2 * DAY, count: 1, sum: 5 });
        assertEqual(r.skipped, 0);
    });

    runner.it('bucketTimeSeries: omitting value counts each item', () => {
        const r = bucketTimeSeries([{ t: 0 }, { t: 1 }], { time: "t", bucketMs: 1000 });
        assertEqual(r.buckets[0], { bucketStart: 0, bucketEnd: 1000, count: 2, sum: 2 });
    });

    runner.it('bucketTimeSeries: string dates + unparseable skip', () => {
        const r = bucketTimeSeries(
            [{ d: "1970-01-01T00:00:00Z" }, { d: "not-a-date" }],
            { time: "d", bucketMs: 86400000 }
        );
        assertEqual(r.buckets.length, 1);
        assertEqual(r.buckets[0].bucketStart, 0);
        assertEqual(r.skipped, 1);
    });
});

runner.end();
