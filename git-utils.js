import { spawn } from "child_process";
import * as path from "path";
import * as fs from "fs";

/**
 * Read-only git visibility (status/log/diff/show/blame/ls-files/rev-parse/
 * describe) WITHOUT the git write vectors.
 *
 * This is a SEPARATE, narrower execution path from runSystemCommand — `git`
 * stays banned there. Safety is structural, not advisory:
 *   - spawn("git", [...forced, subcommand, ...args]) with NO shell, so there
 *     is no metacharacter surface by construction;
 *   - `cwd` requires "r" permission on its realpath;
 *   - subcommand allowlist (hard check post-normalization) — everything else
 *     rejected, so no commit/push/checkout/config/clone/... ever spawn;
 *   - forced flags disable pagers and the ext transport helper; external
 *     diff/textconv are unreachable because config nulling removes the only
 *     place their commands are defined; GIT_OPTIONAL_LOCKS=0 stops git status
 *     from WRITING the index cache — the read-only claim includes
 *     "creates no files";
 *   - argument blacklist kills the config/global-option injection vectors
 *     (`-c`, `-C`, `--git-dir=`, `--work-tree=`, `--output=`, `--config*`,
 *     `--exec-path`, `--paginate`, ...) including value-attached forms;
 *   - the environment is rebuilt from scratch: PATH plus four GIT_* hardening
 *     vars — every ambient GIT_* (incl. GIT_ALTERNATE_OBJECT_DIRECTORIES,
 *     GIT_DIR, hooks-related vars) is stripped; GIT_CONFIG_GLOBAL points at
 *     the null device and GIT_CONFIG_NOSYSTEM=1 so no user/system gitconfig
 *     can inject pagers, external diff tools, or aliases;
 *   - output is captured with a hard byte cap; timeout kills the child.
 */
export default function getGitUtils({ checkDirPathPermissions }) {

    const ALLOWED_SUBCOMMANDS = new Set([
        "status", "log", "diff", "show", "blame",
        "ls-files", "rev-parse", "describe",
    ]);

    // Always-injected, before the subcommand (git only accepts global options there).
    // NOTE: --no-ext-diff/--no-textconv are diff-subcommand options, NOT global
    // ones (git rejects them here), and `-c diff.external=` with an empty value
    // ENABLES ext-diff with a broken command. The same protection is achieved by
    // config nulling instead: external diff/askPass commands only ever come from
    // user/system gitconfig (unreachable here), and .gitattributes filter
    // drivers without a config-defined driver are inert.
    const FORCED_FLAGS = [
        "--no-pager",
        "-c", "core.pager=cat",
        "-c", "protocol.ext.allow=never",
    ];

    // Rejected user arguments (compared as the flag NAME, i.e. the part before
    // "=", so `--git-dir=X` and `--output=X` are caught, not just bare forms).
    const BANNED_ARG_NAMES = new Set([
        "-c", "-C",              // config override / directory switch
        "--exec-path", "--git-dir", "--work-tree", "--namespace", "--super-prefix",
        "--paginate",            // re-enable pager (we force --no-pager)
        "--ext-diff",            // re-enable external diff (we force --no-ext-diff)
        "--textconv",            // re-enable external textconv
    ]);
    // Rejected by prefix (value-attached variants of the above families).
    const BANNED_ARG_PREFIXES = ["--config", "--output"];

    const DEFAULT_TIMEOUT_MS = 30000;
    const MAX_OUTPUT_BYTES = 1_000_000;

    function isBannedArg(arg) {
        const name = arg.split("=")[0];
        if (BANNED_ARG_NAMES.has(name)) return true;
        return BANNED_ARG_PREFIXES.some((prefix) => name.startsWith(prefix));
    }

    /**
     * gitReadOnly(cwd, subcommand, args = [], { timeoutMs } = {})
     * Returns { statusOk, exitCode, message, stdout, stderr, truncated }.
     * Rejects (resolves statusOk:false) on every blocked vector instead of
     * throwing, mirroring runSystemCommand's shape.
     */
    function gitReadOnly(cwd, subcommand, args = [], { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
        return new Promise((resolve) => {
            try {
                // 1. Subcommand allowlist (exact lowercase match after trim)
                const sub = typeof subcommand === "string" ? subcommand.trim() : "";
                if (!ALLOWED_SUBCOMMANDS.has(sub)) {
                    return resolve({
                        statusOk: false,
                        exitCode: null,
                        message: `Security Filter Violation: git subcommand '${subcommand}' is not allowed. Read-only subset: ${[...ALLOWED_SUBCOMMANDS].join(", ")}.`,
                    });
                }

                // 2. Argument validation (strings only, blacklist on flag names)
                if (!Array.isArray(args)) {
                    return resolve({ statusOk: false, exitCode: null, message: "Security Filter Violation: args must be an array of strings." });
                }
                for (const arg of args) {
                    if (typeof arg !== "string") {
                        return resolve({ statusOk: false, exitCode: null, message: "Security Filter Violation: every argument must be a string." });
                    }
                    if (isBannedArg(arg)) {
                        return resolve({
                            statusOk: false,
                            exitCode: null,
                            message: `Security Filter Violation: git argument '${arg}' can override the read-only sandbox and is prohibited.`,
                        });
                    }
                }

                // 3. cwd: realpath + "r" permission (same canonicalization as runSystemCommand)
                const absoluteCwd = path.resolve(cwd);
                let realCwd;
                try {
                    realCwd = fs.realpathSync(absoluteCwd);
                } catch {
                    return resolve({ statusOk: false, exitCode: null, message: "Directory path invalid or missing." });
                }
                if (!checkDirPathPermissions(realCwd, "read")) {
                    return resolve({ statusOk: false, exitCode: null, message: "Unauthorized directory read path." });
                }

                // 4. Rebuilt environment (see module docstring). "/dev/null" is
                //    understood by both Unix shells and Git-for-Windows (MSYS);
                //    Node's os.devNull ("\\.\nul") is NOT accepted by git.
                const env = {
                    PATH: process.env.PATH || "",
                    GIT_CONFIG_GLOBAL: "/dev/null",
                    GIT_CONFIG_NOSYSTEM: "1",
                    GIT_TERMINAL_PROMPT: "0",
                    GIT_OPTIONAL_LOCKS: "0",
                };

                // 5. Shell-free spawn — no metacharacter surface by construction
                const child = spawn("git", [...FORCED_FLAGS, sub, ...args], {
                    cwd: realCwd,
                    shell: false,
                    env,
                    timeout: Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS),
                });

                let stdout = "";
                let stderr = "";
                let truncated = false;

                child.stdout.on("data", (data) => {
                    if (stdout.length < MAX_OUTPUT_BYTES) stdout += data.toString();
                    else truncated = true;
                });
                child.stderr.on("data", (data) => {
                    if (stderr.length < MAX_OUTPUT_BYTES) stderr += data.toString();
                    else truncated = true;
                });

                child.on("close", (code, signal) => {
                    if (signal) {
                        resolve({
                            statusOk: false,
                            exitCode: code,
                            message: `git ${sub} was terminated (${signal}) — timeout or signal.`,
                            stdout: stdout.slice(0, MAX_OUTPUT_BYTES),
                            stderr: stderr.slice(0, MAX_OUTPUT_BYTES),
                            truncated,
                        });
                    } else if (code !== 0) {
                        resolve({
                            statusOk: false,
                            exitCode: code,
                            message: `git ${sub} exited with code ${code}.`,
                            stdout,
                            stderr,
                            truncated,
                        });
                    } else {
                        resolve({
                            statusOk: true,
                            exitCode: 0,
                            message: `git ${sub} completed successfully (read-only path).`,
                            stdout,
                            stderr,
                            truncated,
                        });
                    }
                });

                child.on("error", (err) => {
                    resolve({
                        statusOk: false,
                        exitCode: null,
                        message: `Failed to start git: ${err.message}`,
                        stdout: "",
                        stderr: err.message,
                        truncated: false,
                    });
                });
            } catch (err) {
                resolve({ statusOk: false, exitCode: null, message: `Internal git filter crash: ${err.message}` });
            }
        });
    }

    return {
        gitReadOnly,
    };
}
