// test/cron-utils-test.js — mission #7 (2026-12-18): cron parsing + DST-safe nextRuns.
// Lives in its own suite per the mission; parses/executes via the date-utils
// exports on the merged index.js surface.
import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({});
const { parseCron, nextRuns } = utils;

runner.describe('Cron Utils', () => {

    // ── parseCron ──────────────────────────────────────────────────────────────

    runner.it('parses wildcards/steps/ranges with Vixie restriction flags', () => {
        const p = parseCron("*/15 9-17 * * 1-5");
        assertEqual(p.statusOk, true);
        assertEqual(p.minute, [0, 15, 30, 45]);
        assertEqual(p.hour[0], 9); assertEqual(p.hour[8], 17); assertEqual(p.hour.length, 9);
        assertEqual(p.domRestricted, false);
        assertEqual(p.dowRestricted, true);
    });

    runner.it('accepts month/day names (case-insensitive)', () => {
        const p = parseCron("0 0 1 JAN SUN");
        assertEqual(p.month, [1]);
        assertEqual(p.dayOfWeek, [0]);
        assertEqual(parseCron("0 0 1 jan sun").statusOk, true);
    });

    runner.it('dayOfWeek 7 folds to Sunday: single, "7-7", and "5-7" (no reversed-range false alarm)', () => {
        assertEqual(parseCron("0 0 * * 7").dayOfWeek, [0]);
        assertEqual(parseCron("0 0 * * 7-7").dayOfWeek, [0]);
        assertEqual(parseCron("0 0 * * 5-7").dayOfWeek, [0, 5, 6]);
    });

    runner.it('bare a/n means a–max (Vixie); lists and */n work', () => {
        assertEqual(parseCron("5/20 * * * *").minute, [5, 25, 45]);
        assertEqual(parseCron("1,15,30 * * * *").minute, [1, 15, 30]);
    });

    runner.it('rejects: wrong field count, out-of-range, reversed range, empty item, step 0, junk', () => {
        assertEqual(parseCron("* * * *").statusOk, false);
        assertEqual(parseCron("61 * * * *").statusOk, false);
        assertEqual(parseCron("5-2 * * * *").statusOk, false);
        assertEqual(parseCron("1,,2 * * * *").statusOk, false);
        assertEqual(parseCron("*/0 * * * *").statusOk, false);
        assertEqual(parseCron("MONDAY * * * *").statusOk, false);
        assertEqual(parseCron("").statusOk, false);
        assertEqual(parseCron(null).statusOk, false);
    });

    // ── nextRuns ───────────────────────────────────────────────────────────────

    runner.it('daily UTC schedule from a fixed instant', () => {
        const r = nextRuns("0 12 * * *", "UTC", 2, { after: "2026-03-28T00:00:00Z" });
        assertEqual(r.statusOk, true);
        assertEqual(r.runs.map(x => x.iso), ["2026-03-28T12:00:00.000Z", "2026-03-29T12:00:00.000Z"]);
    });

    runner.it('SPRING-FORWARD: label inside the gap never fires (Dublin 01:30, 2026-03-29)', () => {
        const r = nextRuns("30 1 * * *", "Europe/Dublin", 2, { after: "2026-03-28T00:00:00Z" });
        assertEqual(r.runs.length, 2);
        assertEqual(r.runs[0].iso, "2026-03-28T01:30:00.000Z"); // Saturday, IST
        assertEqual(r.runs[1].local.day, 30);                     // the 29th is skipped entirely
        assertEqual(r.runs[1].local.hours, 1);
        assertEqual(r.runs[1].iso, "2026-03-30T00:30:00.000Z");   // 01:30 BST
    });

    runner.it('FALL-BACK: repeated 01:30 label fires EXACTLY ONCE at the earlier instant', () => {
        const r = nextRuns("30 1 * * *", "Europe/Dublin", 3, { after: "2026-10-23T00:00:00Z" });
        assertEqual(r.runs.length, 3);
        const day25 = r.runs.filter(x => x.local.day === 25);
        assertEqual(day25.length, 1);
        assertEqual(day25[0].iso, "2026-10-25T00:30:00.000Z"); // BST side, not the 01:30Z repeat
    });

    runner.it('Vixie OR-semantics when both dom and dow are restricted', () => {
        // Feb 2026: Fridays the 6th/13th/20th — the 13th is also a Friday, and
        // 6/20 match by dow while any 13th matches by dom: the union fires.
        const r = nextRuns("0 0 13 * FRI", "UTC", 3, { after: "2026-02-01T00:00:00Z" });
        assertEqual(r.runs.map(x => x.local.day), [6, 13, 20]);
    });

    runner.it('AND-semantics when only one side is restricted (dom=* → pure dow filter)', () => {
        // 2026-03-01 is a Sunday; the next Monday is the 2nd.
        const r = nextRuns("0 0 * * MON", "UTC", 1, { after: "2026-03-01T00:00:00Z" });
        assertEqual(r.runs[0].iso, "2026-03-02T00:00:00.000Z");
        // dom-only: next 13th regardless of weekday
        const d = nextRuns("0 0 13 * *", "UTC", 1, { after: "2026-03-01T00:00:00Z" });
        assertEqual(d.runs[0].local.day, 13);
    });

    runner.it('leap-day schedule waits for a real Feb 29', () => {
        const r = nextRuns("0 0 29 2 *", "UTC", 1, { after: "2027-01-01T00:00:00Z" });
        assertEqual(r.runs[0].iso, "2028-02-29T00:00:00.000Z");
    });

    runner.it('impossible expression (Feb 31): statusOk true, zero runs, explanatory message', () => {
        const r = nextRuns("0 0 31 2 *", "UTC", 1, { after: "2026-01-01T00:00:00Z" });
        assertEqual(r.statusOk, true);
        assertEqual(r.runs.length, 0);
        assertTrue(typeof r.message === "string");
    });

    runner.it('default after=now: runs satisfy the schedule', () => {
        const r = nextRuns("*/5 * * * *", "UTC", 3);
        assertEqual(r.statusOk, true);
        assertEqual(r.runs.length, 3);
        assertTrue(r.runs.every(x => x.local.minutes % 5 === 0 && x.local.seconds === 0));
        assertTrue(r.runs[0].epochMs <= r.runs[1].epochMs && r.runs[1].epochMs <= r.runs[2].epochMs);
    });

    runner.it('after= accepts a bare wall-time string in the schedule zone', () => {
        // "12:30" is Dublin wall time (BST ⇒ 11:30Z); the next noon-Dublin run
        // is June 2 12:00 local = 11:00Z.
        const r = nextRuns("0 12 * * *", "Europe/Dublin", 1, { after: "2026-06-01T12:30:00" });
        assertEqual(r.runs[0].iso, "2026-06-02T11:00:00.000Z");
    });

    runner.it('rejects bad expression, bad zone, out-of-range count', () => {
        const bad = nextRuns("nonsense", "UTC", 1);
        assertEqual(bad.statusOk, false);
        assertEqual(bad.runs.length, 0);
        assertEqual(nextRuns("* * * * *", "UTC", 0).statusOk, false);
        assertEqual(nextRuns("* * * * *", "UTC", 1001).statusOk, false);
        assertEqual(nextRuns("* * * * *", "Not/AZone", 1).statusOk, false);
    });
});

// Helper assertions
function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}

function assertTrue(val, msg = "") {
    if (!val) throw new Error(`${msg ? msg + ": " : ""}Expected truthy value but got ${val}`);
}

runner.end();
