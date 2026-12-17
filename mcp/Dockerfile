# mnm-node-utilities MCP server — container pattern
#
# Build (from the REPO ROOT, the context must include both package locations):
#   docker build -f mcp/Dockerfile -t mnm-node-utilities-mcp .
#
# Run (stdio over Docker is awkward by design — MCP stdio servers are usually
# spawned as subprocesses. For a stdio client, use: docker run -i --rm ...):
#   docker run -i --rm -v /path/you/grant:/data:ro mnm-node-utilities-mcp \
#     --allowed-paths '[{"path":"/data","permissions":"r"}]'
#
# Security posture (see DEPLOYMENT.md — the honest framing):
#   * runs as the unprivileged "node" user;
#   * the permission model inside is a GUARDRAIL, not a sandbox — OS-level
#     isolation (this container + read-only rootfs + no network unless granted)
#     is the actual security boundary;
#   * mount ONLY the volumes you intend to grant, at their granted mode.
FROM node:22-alpine

# git is needed only for the git-read-only tool; drop this line to shrink the image.
RUN apk add --no-cache git

WORKDIR /app

# Dependencies first (cached layer): the MCP server owns all npm deps.
COPY mcp/package.json mcp/package-lock.json mcp/
RUN cd mcp && npm ci --omit=dev && npm cache clean --force

# Library + server code (no node_modules — see .dockerignore).
COPY package.json ./
COPY *.js ./
COPY helpers ./helpers
COPY mcp ./mcp

USER node

ENTRYPOINT ["node", "mcp/server.js"]
