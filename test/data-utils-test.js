import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({});
const { groupBy, countBy, aggregate, join, uniqueBy, partition, chunk, flatten, pick, omit, renameKeys, compact } = utils;

function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}
function assertTrue(v, msg = "") { if (!v) throw new Error(msg || `Expected truthy but got ${v}`); }

const rows = [
    { dept: "eng", name: "a", sal: 100 },
    { dept: "eng", name: "b", sal: 200 },
    { dept: "ops", name: "c", sal: 150 },
];

runner.describe('Data Utils', () => {

    runner.it('groupBy: by field, insertion order preserved', () => {
        const g = groupBy(rows, "dept");
        assertEqual(Object.keys(g), ["eng", "ops"]);
        assertEqual(g.eng.map((r) => r.name), ["a", "b"]);
        assertEqual(g.ops.map((r) => r.name), ["c"]);
    });

    runner.it('groupBy: by function key', () => {
        const g = groupBy([1, 2, 3, 4], (n) => (n % 2 === 0 ? "even" : "odd"));
        assertEqual(g.odd, [1, 3]); assertEqual(g.even, [2, 4]);
    });

    runner.it('countBy: counts per key', () => {
        assertEqual(countBy(rows, "dept"), { eng: 2, ops: 1 });
    });

    runner.it('aggregate: sum/avg/count grouped by field', () => {
        const r = aggregate(rows, { by: "dept", metrics: [
            { name: "total", field: "sal", op: "sum" },
            { name: "average", field: "sal", op: "avg" },
            { name: "n", op: "count" },
        ] });
        assertEqual(r.find((x) => x.dept === "eng"), { dept: "eng", total: 300, average: 150, n: 2 });
        assertEqual(r.find((x) => x.dept === "ops"), { dept: "ops", total: 150, average: 150, n: 1 });
    });

    runner.it('join: inner + left, composite keys', () => {
        const l = [{ id: 1, x: "a" }, { id: 2, x: "b" }];
        const r = [{ id: 1, y: "z" }];
        assertEqual(join(l, r, "id"), [{ id: 1, x: "a", y: "z" }]);
        const leftJoin = join(l, r, "id", { type: "left" });
        assertEqual(leftJoin.length, 2);
        assertEqual(leftJoin[1], { id: 2, x: "b" });
        // different key names
        assertEqual(join([{ k: 1 }], [{ id: 1, v: 9 }], ["k", "id"]), [{ k: 1, id: 1, v: 9 }]);
    });

    runner.it('uniqueBy: keeps first, order preserved', () => {
        const r = uniqueBy([{ id: 1 }, { id: 2 }, { id: 1 }], "id");
        assertEqual(r, [{ id: 1 }, { id: 2 }]);
    });

    runner.it('partition: by field truthiness and by predicate fn', () => {
        const [yes, no] = partition([{ ok: true }, { ok: false }, { ok: 1 }], "ok");
        assertEqual(yes.length, 2); assertEqual(no.length, 1);
        const [big, small] = partition([1, 5, 2, 8], (n) => n > 3);
        assertEqual(big, [5, 8]); assertEqual(small, [1, 2]);
    });

    runner.it('chunk: size clamped to ≥1', () => {
        assertEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
        assertEqual(chunk([1, 2, 3], 0), [[1], [2], [3]]);
    });

    runner.it('flatten: depth-limited and full', () => {
        assertEqual(flatten([1, [2, [3, [4]]]]), [1, 2, 3, 4]);
        assertEqual(flatten([1, [2, [3, [4]]]], 1), [1, 2, [3, [4]]]);
    });

    runner.it('pick / omit / renameKeys', () => {
        const o = { a: 1, b: 2, c: 3 };
        assertEqual(pick(o, ["a", "c"]), { a: 1, c: 3 });
        assertEqual(omit(o, ["b"]), { a: 1, c: 3 });
        assertEqual(renameKeys(o, { a: "A", c: "C" }), { A: 1, b: 2, C: 3 });
        assertEqual(pick(o, ["a", "missing"]), { a: 1 }); // missing keys ignored
    });

    runner.it('compact: drops null/undefined recursively', () => {
        assertEqual(compact({ a: 1, b: null, c: undefined, d: { e: null, f: 2 } }), { a: 1, d: { f: 2 } });
        assertEqual(compact([1, null, 2, undefined, 3]), [1, 2, 3]);
    });

    runner.it('compact: dropEmpty removes "" / [] / {}', () => {
        assertEqual(compact({ a: 1, b: "", c: [], d: {}, e: [1, "", null] }, { dropEmpty: true }), { a: 1, e: [1] });
    });

    runner.it('non-array inputs are treated as empty (no throw)', () => {
        assertEqual(groupBy(null, "k"), {});
        assertEqual(uniqueBy(undefined, "k"), []);
        assertEqual(chunk("nope", 2), []);
    });
});

runner.end();
