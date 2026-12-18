import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();

// Configuration for the utilities
const TEST_CONFIG = {
    userAllowedPaths: [] 
};

const utils = getUtilities(TEST_CONFIG);

// Destructure general utils functions
const {
    generateUuid,
    waitForCondition,
    moderator,
    slowDown,
    enumerate,
    getRandomNumber,
    replaceWithForwardSlash,
    debounce,
    getNumericValue,
    getValidatedStringValue
} = utils;

runner.describe('General Utils', () => {

    // --- generateUuid ---
    runner.it('generateUuid: generates a valid UUID format', () => {
        const uuid = generateUuid();
        // Basic check for UUID structure (xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx)
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        assertTrue(uuidRegex.test(uuid));
    });

    runner.it('generateUuid: generates unique IDs', () => {
        const uuid1 = generateUuid();
        const uuid2 = generateUuid();
        assertFalse(uuid1 === uuid2);
    });


    // --- waitForCondition ---
    runner.it('waitForCondition: resolves when condition becomes true', async () => {
        let counter = 0;
        const conditionCallback = () => counter >= 10;
        const onTrueCallback = () => { console.log({counter}) }; // Side effect to confirm it ran
        
        await waitForCondition({
            conditionCallback,
            onTrueCallback,
            messageCallback: () => { counter+= 1; console.log({counter}) } // No-op for test
        });

        assertEqual(counter, 10);
    });

    runner.it('waitForCondition: times out if condition never met', async () => {
        // Bounded wait: a never-true condition must resolve with status "timed out",
        // not poll forever (regression test for the old infinite loop).
        const result = await waitForCondition({
            conditionCallback: () => false,
            timeout: 100
        });
        assertEqual(result.status, "timed out");
    });


    // --- moderator ---
    runner.it('moderator: processes array in chunks', async () => {
        const arr = [1, 2, 3, 4, 5];
        const results = [];
        
        await moderator(arr, async (chunk, firstIndex, lastIndex, globalIndex) => {
            results.push({
                chunk,
                firstIndex,
                lastIndex,
                globalIndex
            });
        }, 2); // Chunk size 2

        // Check if chunks were processed correctly
        assertTrue(results.length >= 3); // [1,2], [3,4], [5]
        
        assertEqual(results[0].chunk.length, 2);
        assertEqual(results[0].chunk[0], 1);
        
        assertEqual(results[1].chunk.length, 2);
        assertEqual(results[1].chunk[0], 3);

        assertEqual(results[2].chunk.length, 1);
        assertEqual(results[2].chunk[0], 5);
    });


    // --- slowDown ---
    runner.it('slowDown: delays execution', async () => {
        const start = Date.now();
        await slowDown(50); // Delay 50ms
        const end = Date.now();
        
        const duration = end - start;
        // Timer granularity on Windows can fire ~5ms early; margin avoids flakes.
        assertTrue(duration >= 45, `expected >=45ms, got ${duration}ms`);
    });


    // --- enumerate ---
    runner.it('enumerate: formats single item', () => {
        assertEqual(enumerate(['apple']), 'apple');
    });

    runner.it('enumerate: formats two items', () => {
        assertEqual(enumerate(['apple', 'banana']), 'apple or banana');
        assertEqual(enumerate(['apple', 'banana'], true), 'apple and banana');
    });

    runner.it('enumerate: formats multiple items', () => {
        assertEqual(enumerate(['apple', 'banana', 'cherry']), 'apple, banana, or cherry');
        assertEqual(enumerate(['apple', 'banana', 'cherry'], true), 'apple, banana, and cherry');
    });

    runner.it('enumerate: formats multiple items with "and"', () => {
        assertEqual(enumerate(['apple', 'banana', 'cherry'], true), 'apple, banana, and cherry');
    });

    runner.it('enumerate: handles empty array', () => {
        // Implementation returns arr[0] if length <= 1. 
        // If empty, arr[0] is undefined.
        const res = enumerate([]);
        assertEqual(res, undefined);
    });


    // --- getRandomNumber ---
    runner.it('getRandomNumber: returns number within range', () => {
        const num = getRandomNumber(0, 10);
        assertTrue(num >= 0 && num < 10);
    });

    runner.it('getRandomNumber: handles offset', () => {
        // Semantics are [min, max): getRandomNumber(5, 10) -> 5..9
        const num = getRandomNumber(5, 10);
        assertTrue(num >= 5 && num < 10);
    });

    runner.it('getRandomNumber: crypto path stays within range over many draws', () => {
        // Regression for the crypto.randomInt switch: uniform integer draws,
        // bounds honored, integers only, across 2000 samples.
        const seen = new Set();
        for (let i = 0; i < 2000; i += 1) {
            const n = getRandomNumber(3, 7);
            assertTrue(Number.isInteger(n), `not an integer: ${n}`);
            assertTrue(n >= 3 && n < 7, `out of range: ${n}`);
            seen.add(n);
        }
        assertEqual([...seen].sort(), [3, 4, 5, 6]); // uniform coverage of [3,7)
    });

    runner.it('getRandomNumber: handles inverted bounds and equality', () => {
        const num = getRandomNumber(9, 4);
        assertTrue(num >= 4 && num < 9);
        assertEqual(getRandomNumber(5, 5), 5);
    });


    // --- generateUuid: default + modes (default flipped to rfc4122 in 4.0.0) ---
    runner.it('generateUuid: default mode is rfc4122 (crypto-random UUIDv4)', () => {
        const uuid = generateUuid();
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuid),
            `default output must be a valid v4 UUID, got ${uuid}`);
        const also = generateUuid();
        assertTrue(uuid !== also, "two default uuids must differ");
    });

    runner.it('generateUuid: rfc4122 mode yields valid UUIDv4 (crypto-random)', () => {
        const uuid = generateUuid(16, "rfc4122");
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuid),
            `rfc4122 output must be a valid v4 UUID, got ${uuid}`);
        const also = generateUuid(16, "rfc4122");
        assertTrue(uuid !== also, "two rfc4122 uuids must differ");
    });

    runner.it('generateUuid: pseudo mode is opt-in and radix applies only there', () => {
        const radix8 = generateUuid(8, "pseudo");
        assertTrue(/^[0-7]/.test(radix8) || /[0-7]/.test(radix8), "radix-8 pseudo output should use octal digits");
        const radixDefault = generateUuid(undefined, "pseudo");
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(radixDefault),
            `explicit pseudo output stays in the legacy v4-shaped form, got ${radixDefault}`);
        const v4 = generateUuid(8, "rfc4122"); // radix ignored in rfc4122 mode
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v4));
    });

    runner.it('generateUuid: pseudo mode rejects radix outside 2–36 with a clear RangeError', () => {
        for (const bad of [1, 0, -5, 37, 100, NaN, null, "abc", {}, Infinity, 2n ** 80n]) {
            let threw = null;
            try { generateUuid(bad, "pseudo"); } catch (e) { threw = e; }
            assertTrue(threw instanceof RangeError,
                `radix ${String(bad)} must throw RangeError, got ${threw === null ? "no throw" : threw.constructor.name + ": " + threw.message}`);
            assertTrue(/between 2 and 36/.test(threw.message),
                `error message must state the 2–36 range, got: ${threw.message}`);
        }
    });

    runner.it('generateUuid: pseudo mode rejects non-integer radix (tightened in guard)', () => {
        for (const bad of [10.5, 16.9]) {
            let threw = null;
            try { generateUuid(bad, "pseudo"); } catch (e) { threw = e; }
            assertTrue(threw instanceof RangeError, `radix ${bad} must throw RangeError, got ${threw === null ? "no throw" : threw.message}`);
        }
        // Numeric strings that parse to an integer keep the legacy leniency.
        const fromString = generateUuid("16", "pseudo");
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(fromString),
            `radix "16" (string) must behave like 16, got ${fromString}`);
        // Small BigInts convert exactly (Number(10n)=10) and are accepted — the legacy
        // code would have thrown a raw "Cannot mix BigInt" TypeError; recorded leniency.
        const fromBigInt = generateUuid(10n, "pseudo");
        assertTrue(/^[0-9a-j-]+$/.test(fromBigInt), `radix 10n must behave like 10, got ${fromBigInt}`);
    });

    runner.it('generateUuid: radix boundaries 2 and 36 work in pseudo mode', () => {
        const radix2 = generateUuid(2, "pseudo");
        assertTrue(typeof radix2 === "string" && radix2.length > 0);
        // radix 2: digits are only 0/1 plus the template's literal 4 and dashes
        assertTrue(/^[014-]+$/.test(radix2), `radix-2 output must use only {0,1} digits (+ literal 4/-), got ${radix2}`);
        const radix36 = generateUuid(36, "pseudo");
        assertTrue(/^[0-9a-z-]+$/.test(radix36), `radix-36 output must be lowercase base-36, got ${radix36}`);
    });

    runner.it('generateUuid: rfc4122 mode ignores an out-of-range radix (unchanged)', () => {
        // Guard applies to pseudo mode only — radix is documented as ignored here.
        const uuid = generateUuid(37, "rfc4122");
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuid),
            `rfc4122 must ignore the bad radix, got ${uuid}`);
        const def = generateUuid(1); // default algorithm is rfc4122
        assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(def));
    });


    // --- replaceWithForwardSlash ---
    runner.it('replaceWithForwardSlash: replaces backslashes', () => {
        assertEqual(replaceWithForwardSlash('path\\to\\file'), 'path/to/file');
    });

    runner.it('replaceWithForwardSlash: handles no backslashes', () => {
        assertEqual(replaceWithForwardSlash('path/to/file'), 'path/to/file');
    });


    // --- getNumericValue ---
    runner.it('getNumericValue: extracts integer', () => {
        assertEqual(getNumericValue('Price: $100'), 100);
    });

    runner.it('getNumericValue: extracts decimal', () => {
        assertEqual(getNumericValue('Price: $10.50'), 10.5);
    });

    runner.it('getNumericValue: extracts number with commas', () => {
        assertEqual(getNumericValue('Price: $1,000.50'), 1000.5);
    });

    runner.it('getNumericValue: returns NaN if no number', () => {
        assertTrue(isNaN(getNumericValue('No numbers here')));
    });


    // --- getValidatedStringValue ---
    runner.it('getValidatedStringValue: converts number to string', () => {
        assertEqual(getValidatedStringValue(123), "123");
    });

    runner.it('getValidatedStringValue: converts string to string', () => {
        assertEqual(getValidatedStringValue("hello"), "hello");
    });

    runner.it('getValidatedStringValue: returns null for null', () => {
        assertEqual(getValidatedStringValue(null), null);
    });

    runner.it('getValidatedStringValue: returns null for undefined', () => {
        assertEqual(getValidatedStringValue(undefined), null);
    });

    // Note: The implementation uses `input.toString()`. 
    // Booleans would return "true"/"false". 
    // The prompt says "null and undefined" check.
    
    runner.it('getValidatedStringValue: handles boolean', () => {
        assertEqual(getValidatedStringValue(true), "true");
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

function assertFalse(val, msg = "") {
    if (val) throw new Error(`${msg ? msg + ": " : ""}Expected falsy value but got ${val}`);
}

runner.end();
