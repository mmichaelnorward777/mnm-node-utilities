## Module: `hash-utils`

Deterministic cryptographic hashing (zero-dependency, Node's built-in `crypto`). Hashing is exactly the kind of work an LLM cannot synthesize — these tools turn "compute/verify a digest" into one reliable call (download verification, dedupe keys, cache invalidation).

The algorithm list is an explicit **allowlist** — deliberately *not* `crypto.getHashes()` wholesale: the weaker/exotic entries there (`md4`, `ripemd`, `shake`, `sm3`, …) invite accidental use of broken primitives.

### Testing the Module

```bash
npm run test-hash-utils
```

### API Reference

#### 1. `hashString(data, algorithm, outputEncoding)`

Hashes a UTF-8 string.

*   **Arguments:**
    *   `data` (`string`): the text to hash.
    *   `algorithm` (`string`, optional): one of `sha256` (default), `sha512`, `sha1`, `md5`.
    *   `outputEncoding` (`string`, optional): `"hex"` (default) or `"base64"`.
*   **Returns:**
    *   `string`: the hex or base64 digest.
*   **Throws:**
    *   `Error`: algorithm outside the allowlist, or unknown output encoding.

Known-vector anchor used across tests: `hashString("abc")` → `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.

#### 2. `hashFile(filePath, algorithm, outputEncoding)`

Hashes a file by **streaming** it — the full file never sits in memory.

*   **Arguments:**
    *   `filePath` (`string`): the file to hash — requires **"r" permission** (throws `Denied Access Error` otherwise, like every fs surface of the library).
    *   `algorithm` / `outputEncoding`: as in `hashString`.
*   **Returns:**
    *   `Promise<string>`: the hex or base64 digest.
*   **Throws:**
    *   `Denied Access Error`: no read permission.
    *   `Error`: allowlist violation, or I/O error (missing file).
