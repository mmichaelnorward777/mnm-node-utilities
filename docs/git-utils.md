## Module: `git-utils`

Read-only git visibility (`status`, `log`, `diff`, `show`, `blame`,
`ls-files`, `rev-parse`, `describe`) **without** the git write vectors.

This is a separate, narrower execution path than `runSystemCommand` — `git`
remains banned there. Safety here is structural, not advisory:

*   **Shell-free spawn** — arguments are passed as an array with `shell:
    false`; there is no metacharacter surface by construction.
*   **Subcommand allowlist** — everything outside
    `status, log, diff, show, blame, ls-files, rev-parse, describe` is
    rejected before anything spawns (no `commit`, `push`, `checkout`,
    `config`, `clone`, …).
*   **cwd requires "r" permission** on its realpath (same canonicalization as
    `runSystemCommand`, defeating symlink routing).
*   **Forced global flags:** `--no-pager`, `-c core.pager=cat`,
    `-c protocol.ext.allow=never`.
*   **Argument blacklist** (compared on the flag *name*, so value-attached
    forms are caught): `-c`, `-C`, `--exec-path`, `--git-dir`, `--work-tree`,
    `--namespace`, `--super-prefix`, `--paginate`, `--ext-diff`, `--textconv`,
    and the `--config*` / `--output*` prefixes.
*   **Rebuilt environment:** `PATH` plus `GIT_CONFIG_GLOBAL=/dev/null`,
    `GIT_CONFIG_NOSYSTEM=1`, `GIT_TERMINAL_PROMPT=0`, `GIT_OPTIONAL_LOCKS=0`.
    Every ambient `GIT_*` variable is stripped (a leaked
    `GIT_ALTERNATE_OBJECT_DIRECTORIES` or `GIT_DIR` is a classic injection
    vector — regression-tested). With user/system config unreachable,
    external diff/pager/textconv commands and aliases cannot be injected,
    and `.gitattributes` filter drivers are inert. `GIT_OPTIONAL_LOCKS=0`
    additionally stops `git status` from *writing* the index cache — the
    read-only claim includes "creates no files".
*   Output captured under a 1 MB cap (`truncated` flag), 30 s default timeout
    (kill on expiry).

### Testing the Module

```bash
npm run test-git-utils
```

(The suite runs against this repository; the CI matrix exercises it on both
Windows and Linux runners.)

### API Reference

#### 1. `gitReadOnly(cwd, subcommand, args, { timeoutMs })`

*   **Arguments:**
    *   `cwd` (`string`): repository (or subdirectory) — requires **"r" permission**.
    *   `subcommand` (`string`): one of the allowlisted subcommands.
    *   `args` (`string[]`, optional): arguments **after** the subcommand
        (e.g. `["-n", "5"]`, `["HEAD:README.md"]`, `["--porcelain"]`).
    *   `timeoutMs` (`number`, optional): default `30000`.
*   **Returns:**
    *   `Promise<{ statusOk, exitCode, message, stdout, stderr, truncated }>`
        — blocked vectors resolve `statusOk: false` with a security message
        (mirroring `runSystemCommand`'s shape) instead of throwing.
*   **Throws:**
    *   Nothing under normal operation (spawn failures are reported in the
        result object).
