import * as fs from "fs";
import * as crypto from "crypto";

/**
 * Deterministic hashing (zero-dependency, Node's `crypto`).
 *
 * The algorithm list is an explicit ALLOWLIST — deliberately NOT
 * crypto.getHashes() wholesale: the weaker/exotic entries there (md4, ripemd,
 * shake, sm3, ...) invite accidental use of broken primitives.
 */
export default function getHashUtils({ checkDirPathPermissions }) {

    const ALLOWED_ALGORITHMS = new Set(["sha256", "sha512", "sha1", "md5"]);
    const DEFAULT_ALGORITHM = "sha256";
    const DEFAULT_ENCODING = "hex";

    function validateOptions(algorithm, outputEncoding) {
        const algo = (algorithm || DEFAULT_ALGORITHM).toLowerCase();
        if (!ALLOWED_ALGORITHMS.has(algo)) {
            throw new Error(
                `Unsupported hash algorithm '${algorithm}'. Allowed: ${[...ALLOWED_ALGORITHMS].join(", ")}.`
            );
        }
        const encoding = (outputEncoding || DEFAULT_ENCODING).toLowerCase();
        if (encoding !== "hex" && encoding !== "base64") {
            throw new Error(`Unsupported output encoding '${outputEncoding}'. Allowed: hex, base64.`);
        }
        return { algo, encoding };
    }

    /**
     * Hashes a UTF-8 string. Returns the digest in `outputEncoding`
     * ("hex" default, or "base64"). Throws on an algorithm outside the allowlist.
     */
    function hashString(data, algorithm = DEFAULT_ALGORITHM, outputEncoding = DEFAULT_ENCODING) {
        const { algo, encoding } = validateOptions(algorithm, outputEncoding);
        return crypto.createHash(algo).update(String(data), "utf8").digest(encoding);
    }

    /**
     * Hashes a file by STREAMING it (never loads it into memory).
     * Requires "r" permission on the path — throws "Denied Access Error"
     * otherwise, like every other fs surface of the library.
     */
    function hashFile(filePath, algorithm = DEFAULT_ALGORITHM, outputEncoding = DEFAULT_ENCODING) {

        if (!checkDirPathPermissions(filePath, "read")) {
            throw new Error("Denied Access Error");
        }

        const { algo, encoding } = validateOptions(algorithm, outputEncoding);

        return new Promise((resolve, reject) => {
            const hash = crypto.createHash(algo);
            const stream = fs.createReadStream(filePath);
            stream.on("error", reject);
            stream.on("data", (chunk) => hash.update(chunk));
            stream.on("end", () => resolve(hash.digest(encoding)));
        });
    }

    return {
        hashString,
        hashFile,
    };
}
