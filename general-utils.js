import * as crypto from "crypto";

export default function getGeneralUtils()   {

    // algorithm: "rfc4122" (default — crypto-random UUIDv4 via
    // crypto.randomUUID(); the radix argument is ignored) or "pseudo"
    // (legacy time-seeded generator, keeps the configurable radix — collision-
    // prone, pass it explicitly only if you depend on the old output shape).
    // radix (pseudo mode only) must be an integer between 2 and 36; an out-of-
    // range value used to surface as a raw RangeError from Number.prototype
    // .toString() — it is now rejected up front with an actionable message.
    function generateUuid(num = 16, algorithm = "rfc4122") {
        if (algorithm === "rfc4122") {
            return crypto.randomUUID();
        }
        const radix = Number(num);
        if (!Number.isInteger(radix) || radix < 2 || radix > 36) {
            throw new RangeError(
                `generateUuid: radix must be an integer between 2 and 36 for algorithm "pseudo" (received ${formatRadixEcho(num)})`
            );
        }
        let dt = new Date().getTime();

        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            let r = (dt + Math.random() * radix) % radix | 0;
            dt = Math.floor(dt / radix);
            return (c == 'x' ? r : (r & 0x3 | 0x8)).toString(radix);
        });
    }

    // Renders the rejected radix for the error message without letting a huge or
    // odd value bloat it: finite numbers print as-is, everything else is shown
    // type-annotated and clipped to 40 characters.
    function formatRadixEcho(value) {
        if (typeof value === "number" && Number.isFinite(value)) {
            return String(value);
        }
        // JSON.stringify can throw (BigInt, circular refs) — fall back to String().
        let rendered;
        try {
            rendered = JSON.stringify(value);
        } catch {
            rendered = undefined;
        }
        return `${typeof value} ${rendered ?? String(value)}`.slice(0, 40);
    }

    async function waitForCondition({ conditionCallback, onTrueCallback, messageCallback, timeout = 30000 }) {
        conditionCallback = conditionCallback ? conditionCallback : () => true;
        messageCallback = messageCallback ? messageCallback : () => {};
        onTrueCallback = onTrueCallback ? onTrueCallback : () => {};
        return await new Promise(resolve => {
            messageCallback();
            let i = 0,
                start = Date.now(),
                evaluating = false,
                interval = setInterval(async () => {
                    // Support both sync and async condition callbacks (Promises are
                    // awaited before evaluation; `evaluating` prevents overlapping ticks).
                    if (evaluating) {
                        return;
                    }
                    evaluating = true;
                    let met = false;
                    try {
                        met = await conditionCallback();
                    } finally {
                        evaluating = false;
                    }
                    if (met) {
                        clearInterval(interval);
                        onTrueCallback();
                        resolve({ status: "success" });
                        return;
                    }
                    if (Date.now() - start >= timeout) {
                        // Bounded wait: never poll forever if the condition is never met.
                        clearInterval(interval);
                        resolve({ status: "timed out" });
                        return;
                    }
                    if (i === 10) {
                        messageCallback();
                        i = 0;
                    }
                    i++;
                }, 10);
        });
    }

    async function moderator(arr, callback, bulkCount = 5) {

        let firstIndex = 0,
            lastIndex = bulkCount;

        async function execute(...args) {

            let i = 0;

            while (i < arr.length) {

                let slicedArr = arr.slice(firstIndex, lastIndex);


                await callback(slicedArr, firstIndex, lastIndex, i);

                if (i + bulkCount < arr.length) {
                    i += bulkCount;
                    firstIndex = i;
                    lastIndex = i + bulkCount;
                } else {
                    i += arr.length - i;
                    firstIndex = i;
                    lastIndex = arr.length;
                }

            }

        }

        await execute();
        return { status: "success" };
    }

    async function slowDown(timeDelay = false) {
        let delay = timeDelay ? timeDelay : 7747;
        await new Promise(resolve => setTimeout(resolve, delay));
    }

    function enumerate(arr, and = false) {
        arr = [...arr];
        if (arr.length > 2) {
            let lastIndex = arr.pop();
            return `${arr.join(", ")}, ${and ? "and" : "or"} ${lastIndex}`;
        } else if(arr.length === 2) {
            let lastIndex = arr.pop();
            return `${arr.join(", ")} ${and ? "and" : "or"} ${lastIndex}`;
        } else {
            return arr[0];
        }
    }

    function getRandomNumber(min = 0, max = 10) {
        // Returns a random integer in [min, max) — the upper bound is exclusive.
        if (max < min) {
            [min, max] = [max, min];
        }
        if (max === min) {
            return min;
        }
        // CSPRNG-backed draw (same [min, max) contract, uniform); falls back to
        // the legacy Math.random path for non-finite input (returns NaN, as
        // before) or if crypto.randomInt is somehow unavailable.
        const useCrypto =
            typeof crypto.randomInt === "function" &&
            Number.isFinite(min) &&
            Number.isFinite(max) &&
            Number.isInteger(min) &&
            Number.isInteger(max);
        if (useCrypto) {
            return crypto.randomInt(min, max);
        }
        return Math.floor(Math.random() * (max - min)) + min;
    }

    const replaceWithForwardSlash = (str) => {
        return str.replace(/\\/gi, "/");
    }

    function debounce(fn, delay = 2500) {
        let timer;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    function getNumericValue(str) {
        let match = str.match(/([\d,]+(?:\.\d{1,2})?)/);
        return match ? Number(match[1].replace(/,/g, "")) : NaN;
    }

    function getValidatedStringValue(input) {
        return input !== null && typeof input !== "undefined" ? input.toString() : null;
    }

    return {
        generateUuid,
        waitForCondition,
        moderator,
        slowDown,
        enumerate,
        getRandomNumber,
        replaceWithForwardSlash,
        debounce,
        getNumericValue,
        getValidatedStringValue,
    }

}


