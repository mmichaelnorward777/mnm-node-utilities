import { fork, execFile, spawn } from 'child_process';
import * as path from "path";
import * as os from 'os';
import * as fs from 'fs';

export default function getNodeUtils({ checkDirPathPermissions, getUserAllowedPaths }) {

    // Strict list of explicitly banned system binaries
    const BANNED_BINARIES = new Set([
        'git', // Explicitly block git execution vectors
        'rm', 'shred', 'dd', 'mkfs', 'truncate', 
        'mv', 'chmod', 'chown', 'ln', 
        'kill', 'pkill', 'top', 'ps', 
        'sh', 'bash', 'zsh', 'cmd', 'powershell',
        'cat', 'less', 'more', 'tail', 'head',
        'sudo', 'su', 'chroot', 'mount', 'umount', 'fdisk',
    ]);

    // The banned set holds bare lowercase binary names, but a command token may
    // carry a path prefix and/or a Windows executable extension (git.exe,
    // cmd.exe, npm.cmd) and any letter case — all of which still resolve to the
    // same binary on Windows. Normalize before the lookup so those variants
    // can't bypass the bans; execution itself still uses the original token.
    const EXECUTABLE_EXTENSION = /\.(exe|cmd|bat|com)$/i;
    function isBannedBinary(token) {
        const normalized = path.basename(token).toLowerCase().replace(EXECUTABLE_EXTENSION, '');
        return BANNED_BINARIES.has(normalized);
    }

    // Strict list of package manager flags that change target directories [npm Docs]
    const BANNED_FLAGS = new Set([
        '--prefix', '-g', '--global', // npm overrides [npm Docs]
        '--target', '-t', '--root',    // pip overrides
    ]);

    function spawnOnChildProcess(filePath) {
        let realFilePath;
        try {
            realFilePath = fs.realpathSync(path.resolve(filePath));
        } catch (error) {
            throw new Error(`File not found or invalid path: ${filePath}`);
        }

        if (!checkDirPathPermissions(realFilePath, "execute")) {
            throw new Error(`Denied Access Error: Execution of ${realFilePath} is not allowed.`);
        }

        // Keep it isolated from the main process context
        return fork(realFilePath, [], { env: { NODE_ENV: 'production' }, serialization: 'json' });
    }

    function getAppDataDirPath() {
        const platform = os.platform();
        if (platform === 'win32') return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
        if (platform === 'linux') return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
        if (platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support');
        throw new Error(`Unsupported platform: ${platform}`);
    }

    // Whitelist for command tokens. After the chain/flag/bounds checks, every token
    // must contain ONLY these characters, which excludes all cmd.exe/shell
    // metacharacters ( > < ^ & | % " ' ! $ * ? ( ) ` ; # ). With this guarantee the
    // tokens can be safely concatenated into a single command string.
    const SAFE_TOKEN = /^[A-Za-z0-9._\-\/\\,:+@~]+$/;

    function runSystemCommand(command, cwd) {
        return new Promise((resolve) => {
            try {
                // 1. Canonicalize the directory to defeat symlink path routing trickery
                const absoluteCwd = path.resolve(cwd);
                let realCwd;
                try {
                    realCwd = fs.realpathSync(absoluteCwd);
                } catch (error) {
                    return resolve({ statusOk: false, message: "Directory path invalid or missing." });
                }

                // 2. Validate userAllowedPaths permissions against the TRUE physical path
                if (!checkDirPathPermissions(realCwd, "execute")) {
                    return resolve({ statusOk: false, message: "Unauthorized directory execution path." });
                }

                // 3. Block Command Chaining entirely (forces the AI to execute single commands one by one)
                if (/[\;&\|\n\r]/.test(command)) {
                    return resolve({
                        statusOk: false,
                        message: "Security Filter Violation: Command chaining tokens (; && | or newlines) are prohibited."
                    });
                }

                // Tokenize command securely into structural array parts
                const parts = command.trim().split(/\s+/);
                const cmd = parts[0];
                let args = parts.slice(1);

                // 4. Block Dangerous System Binaries (normalized: basename, case,
                //    .exe/.cmd/.bat/.com extension — so git.exe / cmd.exe / ./git all hit)
                if (isBannedBinary(cmd)) {
                    return resolve({
                        statusOk: false,
                        message: `Security Filter Violation: Binary command '${cmd}' is explicitly banned.`
                    });
                }

                // 5. Automatic Flag Injection for Ecosystem Lifecycle Safety [npm Docs]
                /* if (cmd === 'npm' || cmd === 'yarn' || cmd === 'pnpm') {
                    const isInstall = args.some(arg => arg === 'install' || arg === 'i' || arg === 'add');
                    if (isInstall && !args.includes('--ignore-scripts')) {
                        args.push('--ignore-scripts'); // Stop package-level malware execution dead [npm Docs]
                    }
                } else if (cmd === 'pip' || cmd === 'pip3') {
                    const isInstall = args.some(arg => arg === 'install');
                    if (isInstall && !args.includes('--no-scripts')) {
                        args.push('--no-scripts'); // Python variant lifecycle script isolation
                    }
                } */

                // 6. Block Path Traversals and System Override Flags
                for (const arg of args) {
                    // Compare the flag NAME, not the whole token: value-attached
                    // forms (npm's `--prefix=./elsewhere`, pip's `-t=path`) carry
                    // the override in the same token and would otherwise slip
                    // past a whole-token lookup even though the bare flag is banned.
                    const flagName = arg.split("=")[0];
                    if (BANNED_FLAGS.has(flagName)) {
                        return resolve({
                            statusOk: false,
                            message: `Security Filter Violation: Directory override flag '${arg}' is prohibited. All actions must remain local.`
                        });
                    }

                    // Strict Out-of-Bounds evaluation (Blocks basic absolute parameters and path hops)
                    if (arg.includes('..') || arg.startsWith('/') || /^[A-Z]:\\/i.test(arg)) {
                        return resolve({
                            statusOk: false,
                            message: `Security Filter Violation: Out-of-bounds path target detected in arguments: '${arg}'`
                        });
                    }
                }

                // 7. Sanitize: the command and every argument must match a strict
                //    whitelist, guaranteeing no shell metacharacters can reach the shell.
                //    (Without this, arguments like `> file.txt` become shell redirections
                //    once concatenated with shell:true — and Node's DEP0190 warns about
                //    exactly this concatenation risk.)
                if (!SAFE_TOKEN.test(cmd) || args.some(arg => !SAFE_TOKEN.test(arg))) {
                    return resolve({
                        statusOk: false,
                        message: "Security Filter Violation: Command or arguments contain prohibited characters. Only letters, digits and the characters . _ - / \\ , : + @ ~ are allowed."
                    });
                }

                // 8. Secure Local Execution Routing
                const platform = os.platform();
                const isWindows = platform === 'win32';

                // Build a restrictive environment PATH that actually includes typical Node installation paths
                // Unix often needs /usr/local/bin for npm/node binaries
                const safePathEnv = isWindows 
                    ? 'C:\\Windows\\system32;C:\\Windows;C:\\Program Files\\nodejs' 
                    : '/usr/bin:/bin:/usr/local/bin';

                // On Windows use cmd.exe via shell:true (needed to resolve .cmd/.bat shims
                // like npm). Because every token passed the whitelist above, we can pass a
                // single pre-joined command string — no args array, so no DEP0190 and no
                // injection surface. On Unix spawn without a shell and pass args verbatim.
                const child = isWindows
                    ? spawn([cmd, ...args].join(' '), {
                        cwd: realCwd,
                        shell: true,
                        timeout: 90000,   // 1.5 minute cutoff threshold allocation
                        env: {
                            PATH: process.env.PATH || safePathEnv // Inherit global path so node/npm binaries are mapped accurately
                        }
                    })
                    : spawn(cmd, args, {
                        cwd: realCwd,
                        timeout: 90000,   // 1.5 minute cutoff threshold allocation
                        env: {
                            PATH: process.env.PATH || safePathEnv // Inherit global path so node/npm binaries are mapped accurately
                        }
                    });

                let stdout = '';
                let stderr = '';

                child.stdout.on('data', (data) => {
                    stdout += data.toString();
                });

                child.stderr.on('data', (data) => {
                    stderr += data.toString();
                });

                // Set up fallback hard timeout closure
                const timer = setTimeout(() => {
                    child.kill();
                    resolve({ statusOk: false, message: "Execution timed out after 90 seconds." });
                }, 90000);

                child.on('close', (code) => {
                    clearTimeout(timer);
                    if (code !== 0) {
                        resolve({ statusOk: false, message: `Command returned an error state (Exit code ${code}).`, stderr: stderr || `Process exited with code ${code}` });
                    } else {
                        resolve({ statusOk: true, message: "Execution finished successfully within workspace boundaries.", stdout, stderr });
                    }
                });

                child.on('error', (err) => {
                    clearTimeout(timer);
                    resolve({ statusOk: false, message: `Failed to start process: ${err.message}`, stderr: err.message });
                });

            } catch (err) {
                resolve({ statusOk: false, message: `Internal code validation crash: ${err.message}` });
            }
        });
    }

    return {
        spawnOnChildProcess, 
        getAppDataDirPath, 
        runSystemCommand
    };
}
