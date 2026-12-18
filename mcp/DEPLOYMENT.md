# Deploying the mnm-node-utilities MCP server

> **The honest framing, up front.** The library's permission model is a
> **guardrail, not a sandbox**. It stops accidents and honest-but-wrong tool
> calls by agents inside a *single-operator, trusted-mount* deployment. It is
> not a hostile-process boundary: the server process runs with the OS
> permissions of the user that starts it. **The real security boundary is
> OS-level isolation** — a dedicated user or (better) a container/VM whose
> mounts, network, and identity you control. Plan capacity accordingly:
>
> | Threat | Actual control |
> |---|---|
> | Agent reads/writes beyond its grant | library permission checks (`userAllowedPaths`) — guardrail |
> | Buggy/malicious code escaping the server | the container/VM boundary — boundary |
> | Hostile network from the server | no network namespace access unless granted |
> | Resource exhaustion | container CPU/memory limits |

## 1. Container deployment

`Dockerfile` in this folder, built **from the repository root** (the build
context must include both package locations):

```bash
docker build -f mcp/Dockerfile -t mnm-node-utilities-mcp .
```

Verified posture of the image (build was run against this repo):

* runs as the unprivileged `node` user (uid 1000);
* root filesystem is app-only — mount data volumes **only** at the paths you
  intend to grant;
* `npm ci --omit=dev`; no package caches;
* `git` is installed only for the `git-read-only` tool — remove that `apk add`
  line to shrink the image if you do not use it.

### Run-hardened (recommended flags)

```bash
docker run -i --rm \
  --read-only \
  --tmpfs /tmp \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --network none \
  --memory 512m --cpus 1 \
  -v /path/to/grant:/data:ro \
  mnm-node-utilities-mcp \
  --config /c.json          # or --allowed-paths / --allow-auto-paths
```

Notes:

* `--read-only` works because the server only *serves* — it writes nothing to
  its own filesystem. Add `--tmpfs` mounts only if a workflow needs scratch
  space (and grant the library the same path).
* `--network none` is the fail-closed twin of the library's `fetch-url`
  gate: even if you misconfigure `--allowed-hosts`, nothing egresses. If you
  deploy with network access, grant hosts **and** keep DNS egress in mind
  (see the documented DNS-rebinding caveat in `docs/network-utils.md`).
* `-v ... :ro` OS-mounts read-only *and* the library grant is `r` — belt and
  braces; never rely on only one layer.
* stdio over `docker run -i` is fine for an MCP client that can spawn the
  process. For remote/shared deployment there is also a **Streamable HTTP**
  transport (`--transport streamable-http`, `--http-host`/`--http-port`, bound to
  **loopback by default**) with **fail-closed bearer auth** — a
  `--bearer-token`/`MNM_BEARER_TOKEN` is mandatory and there is no
  unauthenticated mode. Treat it as a guardrail, not encryption: terminate TLS at
  a reverse proxy, keep the container network namespace/`--network` policy as the
  real boundary, and grant it only the mounts it needs. (Mission 2h, shipped.)

## 2. systemd service example

For a machine-local stdio deployment, MCP stdio servers are normally spawned
by the MCP client (the client manages the process). If you instead need the
server managed by systemd (e.g. for a supervisor-adjacent stdio bridge), the
unit shape is:

```ini
[Unit]
Description=mnm-node-utilities MCP server (stdio)
After=network.target

[Service]
Type=simple
User=mnm-mcp                         # dedicated unprivileged user
Group=mnm-mcp
WorkingDirectory=/opt/mnm-node-utilities/mcp
ExecStart=/usr/bin/node /opt/mnm-node-utilities/mcp/server.js --config /etc/mnm-mcp/config.json
Restart=on-failure
RestartSec=2

# Hardening (OS boundary doing the actual isolation)
NoNewPrivileges=yes
ProtectSystem=strict                # read-only OS + /usr, /etc
ReadWritePaths=/srv/agent-workspace # the ONLY writable place
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
RestrictAddressFamilies=AF_UNIX     # no TCP egress (fetch-url stays denied)
ProtectControlGroups=yes
RestrictNamespaces=yes
LockPersonality=yes
MemoryDenyWriteExecute=yes

[Install]
WantedBy=multi-user.target
```

Graceful shutdown: the server closes the MCP transport and exits 0 on
SIGINT/SIGTERM (double-signal exits immediately), which is exactly what
systemd expects from `Type=simple`.

## 3. Configuration in production

* Always pass **explicit** `userAllowedPaths` (`--allowed-paths`, `--config`,
  or their env twins). The server **refuses to boot** without them unless you
  deliberately pass `--allow-auto-paths` / `MNM_ALLOW_AUTO_PATHS=1` — the
  auto-detected fallback grants FULL `rwdx` to auto-found locations and must
  be an operator decision, never a default.
* Keep config files world-**unreadable** where possible (`chmod 600`); they
  encode your mount/grant topology.
* `fetch-url` is **opt-in twice**: hosts must be allowlisted
  (`--allowed-hosts` / `networkAllowedHosts` in the config file /
  `MNM_ALLOWED_HOSTS`) *and* the operator must include `fetch-url` in the
  toolset (it is NOT in the default `primary` set).
* `run-system-command` needs an `x`-granted cwd, `git` stays banned there;
  repo visibility goes through `git-read-only` with `r` grants.

## 4. What "verified" means for this document

* The container image **build and boot posture were verified locally**
  (`docker build`, `--help`, fail-closed boot with no grants, successful
  stdio boot with a mounted `--config`).
* The systemd unit is an **authored example** — it follows the documented
  signal-handling behavior but was not exercised here (no systemd on this
  host). Treat it as a starting template, not a tested artifact.
