## Module: `general-utils`

This module provides a set of general-purpose utility functions for common programming tasks such as ID generation, array processing, time delays, string manipulation, and condition waiting. It is designed to be lightweight and framework-agnostic.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-general-utils
```

### API Reference

#### 1. `generateUuid(num)`

Generates a pseudo-unique string identifier (UUID-like).

*   **Arguments:**
    *   `num` (`number`, optional): The radix for the generated characters (default `16` for hexadecimal).
*   **Returns:**
    *   `string`: A random alphanumeric string (e.g., `"a1b2c3d4-e5f6-7890-abcd-ef1234567890"`).
*   **Throws:**
    *   None.

#### 2. `waitForCondition({ conditionCallback, onTrueCallback, messageCallback, timeout })`

Polls a condition at a fixed interval (10ms) until it returns `true`, then executes a callback and resolves the promise. The wait is bounded: if the condition is not met within `timeout` milliseconds, polling stops and the promise resolves with a timed-out status (it never loops forever).

*   **Arguments:**
    *   `conditionCallback` (`Function`): A function that returns a boolean (sync or async — Promises are awaited before evaluation). If `true`, the waiting stops.
    *   `onTrueCallback` (`Function`, optional): Executed once when the condition becomes true.
    *   `messageCallback` (`Function`, optional): Executed periodically (every 10 loops, i.e. roughly every 100ms) to allow for progress updates or logging.
    *   `timeout` (`number`, optional): Maximum wait time in milliseconds (default `30000`).
*   **Returns:**
    *   `Promise<Object>`: Resolves with `{ status: "success" }` when the condition is met, or `{ status: "timed out" }` if the timeout elapses first.
*   **Throws:**
    *   None. (Failure to meet the condition is reported via the resolved status object).

#### 3. `moderator(arr, callback, bulkCount)`

Processes an array in chunks (batches) to avoid blocking the event loop with large synchronous operations.

*   **Arguments:**
    *   `arr` (`Array`): The array to process.
    *   `callback` (`Function`): An async function called for each chunk. Signature: `(chunk, firstIndex, lastIndex, globalIndex)`.
    *   `bulkCount` (`number`, optional): The size of each chunk (default `5`).
*   **Returns:**
    *   `Promise<Object>`: Resolves with `{ status: "success" }` when all chunks have been processed.
*   **Throws:**
    *   None.

#### 4. `slowDown(timeDelay)`

Pauses execution for a specified amount of time.

*   **Arguments:**
    *   `timeDelay` (`number`, optional): The delay in milliseconds (default `7747`).
*   **Returns:**
    *   `Promise<void>`: Resolves after the delay.
*   **Throws:**
    *   None.

#### 5. `enumerate(arr, and)`

Formats an array of strings into a grammatically correct list (e.g., `"A, B, and C"`).

*   **Arguments:**
    *   `arr` (`Array`): The array of strings to enumerate.
    *   `and` (`boolean`, optional): If `true`, uses `"and"` as the last connector; otherwise uses `"or"`. (Default `false`).
*   **Returns:**
    *   `string` | `undefined`:
        *   If `arr.length === 0`: `undefined`.
        *   If `arr.length === 1`: The single item.
        *   If `arr.length === 2`: `"A or B"` (or `"A and B"`).
        *   If `arr.length > 2`: `"A, B, or C"` (or `"A, B, and C"`).
*   **Throws:**
    *   None.

#### 6. `getRandomNumber(min, max)`

Generates a random integer within the range `[min, max)`.

*   **Arguments:**
    *   `min` (`number`, optional): The lower bound (inclusive). Default `0`.
    *   `max` (`number`, optional): The upper bound (exclusive). Default `10`. (If `max < min`, the bounds are swapped.)
*   **Returns:**
    *   `number`: A random integer in `[min, max)`. For example, `getRandomNumber(5, 10)` returns values from `5` to `9`.
*   **Throws:**
    *   None.

#### 7. `replaceWithForwardSlash(str)`

Replaces all backslashes (`\`) in a string with forward slashes (`/`).

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `string`: The normalized string.
*   **Throws:**
    *   None.

#### 8. `debounce(fn, delay)`

Creates a debounced version of the provided function that delays invoking `fn` until after `delay` milliseconds have elapsed since the last time the debounced function was invoked.

*   **Arguments:**
    *   `fn` (`Function`): The function to debounce.
    *   `delay` (`number`, optional): The delay in milliseconds (default `2500`).
*   **Returns:**
    *   `Function`: The debounced function.
*   **Throws:**
    *   None.

#### 9. `getNumericValue(str)`

Extracts the first numeric value (integer or decimal, optionally with commas) from a string.

*   **Arguments:**
    *   `str` (`string`): The input string.
*   **Returns:**
    *   `number` | `NaN`: The extracted number, or `NaN` if no number is found.
*   **Throws:**
    *   None.

#### 10. `getValidatedStringValue(input)`

Converts a value to a string, but returns `null` if the input is `null` or `undefined`.

*   **Arguments:**
    *   `input` (`any`): The value to convert.
*   **Returns:**
    *   `string` | `null`: The string representation of the input, or `null`.
*   **Throws:**
    *   None.