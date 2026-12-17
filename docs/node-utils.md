## Module: `node-utils`

This module provides utilities for interacting with the Node.js runtime and the operating system. It focuses on process management, system command execution with security checks, and platform-specific directory resolution.

**Security Note:**
The `runSystemCommand` function enforces permission-based access control. It only executes commands if the target directory (canonicalized via `fs.realpathSync` to defeat symlink tricks) is explicitly allowed in the `userAllowedPaths` configuration with `"execute"` permissions. If permissions are denied, it returns a resolved Promise with an error object instead of throwing.

Beyond permissions, the command itself is filtered:

*   **Command chaining** (`;`, `&&`, `|`, newlines) is rejected outright — one command per call.
*   **Banned binaries** (e.g., `git`, `rm`, `sh`, `cmd`, `powershell`, `sudo`, ...) are rejected. The lookup normalizes the command token to its **bare lowercase basename with any `.exe`/`.cmd`/`.bat`/`.com` extension stripped**, so Windows variants like `git.exe`, `GIT.EXE`, `cmd.exe`, `powershell.exe`, or `./git` hit the same bans.
*   **Directory override flags** (`--prefix`, `-g`, `--global`, `--target`, `-t`, `--root`) and **out-of-bounds paths** (`..`, leading `/`, drive-rooted paths) are rejected in arguments. The flag check compares the **flag name** (the part before `=`), so value-attached forms like npm's `--prefix=./elsewhere` or pip's `-t=path` hit the same bans as the bare flags.
*   **Character whitelist:** after the checks above, the command and every argument must contain only `A-Z a-z 0-9 . _ - / \ , : + @ ~`. This excludes all shell metacharacters (`>`, `<`, `&`, `|`, `%`, quotes, etc.), so argument strings cannot be interpreted as redirections or injections. On Windows the (fully sanitized) command runs as a single concatenated string through `cmd.exe`, which is also required to resolve `.cmd`/`.bat` shims such as `npm`.
*   **Environment stripping:** the child process receives only `PATH`; all other environment variables are stripped.

### Testing the Module

To run the tests for this module, execute the following command from the project root:

```bash
npm run test-node-utils
```

### API Reference

#### 1. `spawnOnChildProcess(filePath)`

Spawns a new Node.js child process by forking the specified JavaScript file. It runs detached from the parent environment (only `NODE_ENV=production` is passed) with JSON serialization for IPC.

*   **Arguments:**
    *   `filePath` (`string`): The path to the Node.js script to fork.
*   **Returns:**
    *   `ChildProcess`: The child process object.
*   **Throws:**
    *   `Error`: If the file at `filePath` does not exist, or if it lacks `"execute"` permission.

#### 2. `getAppDataDirPath()`

Returns the platform-specific path for application data storage (matching the published MCP tool contract: `%APPDATA%` on Windows, `~/.config` on Linux). This path is typically used for storing configuration files or persistent app data.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `string`: The absolute path to the application data directory.
        *   **Windows:** `%APPDATA%` (or `~/AppData/Roaming`).
        *   **Linux:** `$XDG_CONFIG_HOME` (or `~/.config`).
        *   **macOS:** `~/Library/Application Support`.
*   **Throws:**
    *   `Error`: If the platform is unsupported.

#### 3. `runSystemCommand(command, cwd)`

Executes a system command within a specific working directory, after verifying permissions, command-chaining, banned binaries, path bounds, and the argument character whitelist described above. The Promise always resolves (it never rejects); failures are reported through the resolved result object. Commands are killed after a 90-second timeout.

*   **Arguments:**
    *   `command` (`string`): The command to execute (e.g., `"echo hello"`).
    *   `cwd` (`string`): The working directory where the command should be executed.
*   **Returns:**
    *   `Promise<Object>`:
        *   **On Success:**
            ```javascript
            {
                statusOk: true,
                message: "Execution finished successfully within workspace boundaries.",
                stdout: string,   // Standard output
                stderr: string    // Standard error (usually empty on success)
            }
            ```
        *   **On Any Failure (permission denied, invalid directory, security filter violation, banned binary/flag, non-zero exit, start failure, or timeout):**
            ```javascript
            {
                statusOk: false,
                message: string,      // Why the command was blocked or failed
                stderr?: string       // Captured stderr when the process ran and errored
            }
            ```
*   **Throws:**
    *   None. (All failures are reported via the resolved error object).