#!/usr/bin/env node
/**
 * mnm-node-utilities — standalone MCP server (stdio transport).
 *
 * Hosts the tool-descriptor catalog (./tools/secondary-all-tools.js, moved here
 * from the repo root `tools.js`) plus the library's callback registry, without
 * duplicating any tool logic. The catalog remains the single source of truth;
 * this file is only transport + selection/registration + configuration.
 *
 * Tool selection — which descriptors the server registers (highest priority first):
 *   --toolset <name|path>      "primary" (default: curated agent tool set),
 *                              "all" (full catalog minus isSync host-contract skips),
 *                              or a path to a JSON file listing urlNames
 *                              (bare array or { "tools": [...] })
 *   MNM_TOOLSET=<name|path>    Same values, via environment variable
 *
 * Configuration — sets the library's userAllowedPaths (highest priority first):
 *   --allowed-paths <json>     Inline JSON array of { path, permissions } (or plain path strings)
 *   --config <path>            JSON file: bare array, or { "userAllowedPaths": [...],
 *                              "networkAllowedHosts": [...] }
 *   MNM_ALLOWED_PATHS=<json>   Same inline JSON as --allowed-paths
 *   MNM_CONFIG=<path>          Same file format as --config
 *   --allow-auto-paths         Opt in to the auto-detected safe writable paths when
 *                              NO allowed paths are configured (otherwise the server
 *                              FAILS BOOT — those paths are granted FULL "rwdx").
 *
 * Network gating for the fetch-url tool (same philosophy as path grants;
 * fetch-url is denied for every host unless allowlisted):
 *   --allowed-hosts <json>     Inline JSON array of host entries, e.g.
 *                              '["api.example.com","*.files.example.org"]'
 *   --config file              "networkAllowedHosts" key (see above)
 *   MNM_ALLOWED_HOSTS=<json>   Same inline JSON as --allowed-hosts
 *   (none)                     fetch-url denies all hosts (fail-closed)
 *
 * Transport (mission 2h, 2026-12-18):
 *   --transport <stdio|streamable-http>   Default "stdio". streamable-http serves
 *                              the MCP Streamable HTTP transport over node:http
 *                              (SSE + JSON) for remote/shared deployment.
 *   MNM_TRANSPORT=<stdio|streamable-http> Same, via environment variable.
 *   --http-host <host>         Bind address for streamable-http (default
 *                              127.0.0.1 = LOOPBACK ONLY).
 *   MNM_HTTP_HOST=<host>       Same, via environment variable.
 *   --http-port <port>         Port for streamable-http (default 3000; pass 0 for
 *                              an ephemeral port — the chosen port is logged).
 *   MNM_HTTP_PORT=<port>       Same, via environment variable.
 *   --bearer-token <token>     REQUIRED for streamable-http (fail-closed): every
 *                              request must carry `Authorization: Bearer <token>`
 *                              (constant-time compared). There is NO unauthenticated
 *                              HTTP mode.
 *   MNM_BEARER_TOKEN=<token>   Same, via environment variable.
 *
 * NOTE: stdout is reserved for JSON-RPC; every log line here goes to stderr.
 */

import { readFileSync } from "node:fs";
import process from "node:process";
import http from "node:http";
import crypto from "node:crypto";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import getUtilities, { initializeCallbackRegistry } from "../index.js";
import getMcpTools from "./tools/secondary-all-tools.js";
import { PRIMARY_TOOL_NAMES } from "./tools/primary-reduced.js";
import { annotationsFor } from "./tools/tool-annotations.js";

const SERVER_NAME = "mnm-node-utilities";

const readJson = (url) => JSON.parse(readFileSync(url, "utf8"));
const mcpVersion = readJson(new URL("./package.json", import.meta.url)).version;
const libraryVersion = readJson(new URL("../package.json", import.meta.url)).version;

// Everything the human sees is stderr — stdout carries the MCP protocol frames.
const log = (...args) => console.error("[mnm-mcp]", ...args);
const fail = (message) => {
  log("ERROR:", message);
  process.exit(1);
};

const HELP = `mnm-node-utilities MCP server (stdio)

Usage:
  node server.js [--allowed-paths <json>] [--config <path>] [--toolset <name|path>]
                 [--allowed-hosts <json>] [--allow-auto-paths]

Options:
  --allowed-paths <json>   Inline JSON array of allowed path entries, e.g.
                           '[{"path":"F:/data","permissions":"rwd"}]'
                           (permissions letters: r ead, w rite, d elete, x =execute;
                           a plain string entry is treated as read-only by the library)
  --config <path>          JSON config file with the same entries, either a bare array
                           or an object: { "userAllowedPaths": [...],
                           "networkAllowedHosts": [...] }
                           Parsed as data only — the file is never executed.
  --toolset <name|path>    Tool registration set: "primary" (DEFAULT — curated set
                           for agents), "all" (entire catalog, includes the
                           callback/registry tools), or a path to a JSON file of
                           urlNames (bare array or { "tools": [...] }).
  --allowed-hosts <json>   Inline JSON array of hosts for the fetch-url tool, e.g.
                           '["api.example.com","*.cdn.example.org","localhost"]'
                           Entry forms: exact host, "*.suffix" wildcard subdomains,
                           "host:port" pinned port, IP literal. fetch-url DENIES
                           everything unless the host matches (fail-closed).
   --allow-auto-paths       Deliberately enable the auto-detected safe writable paths
                            (granted FULL rwdx) when no allowed paths are configured.
                            Without this flag the server refuses to boot with no
                            explicit path grants.
   --transport <name>       "stdio" (DEFAULT) or "streamable-http". The latter
                            serves MCP over node:http (SSE + JSON) for
                            remote/shared deployment; it is FAIL-CLOSED on auth
                            (see --bearer-token) and binds loopback by default.
   --http-host <host>       streamable-http bind address (default 127.0.0.1,
                            loopback only; set e.g. 0.0.0.0 to expose the network).
   --http-port <port>       streamable-http port (default 3000; 0 = ephemeral).
   --bearer-token <token>   REQUIRED when --transport streamable-http. Every
                            request needs "Authorization: Bearer <token>"
                            (constant-time compared). No unauthenticated HTTP mode.
   -h, --help               Show this help

Environment:
   MNM_ALLOWED_PATHS        Same JSON as --allowed-paths
   MNM_CONFIG               Same file path as --config
   MNM_TOOLSET              Same value as --toolset
   MNM_ALLOWED_HOSTS        Same JSON as --allowed-hosts
   MNM_ALLOW_AUTO_PATHS     Set to "1"/"true" to enable the auto-paths fallback
   MNM_TRANSPORT            Same value as --transport
   MNM_HTTP_HOST            Same value as --http-host
   MNM_HTTP_PORT            Same value as --http-port
   MNM_BEARER_TOKEN         Same value as --bearer-token

Precedence: --allowed-paths > --config > MNM_ALLOWED_PATHS > MNM_CONFIG;
--allowed-hosts > --config (networkAllowedHosts) > MNM_ALLOWED_HOSTS;
--toolset > MNM_TOOLSET (default: "primary"); --transport > MNM_TRANSPORT
(default: "stdio"); --http-host/--http-port/--bearer-token > MNM_HTTP_HOST/
MNM_HTTP_PORT/MNM_BEARER_TOKEN.
With no allowed paths and no --allow-auto-paths the server exits 1 — the
auto-detected fallback grants FULL rwdx and must be an operator decision.
With --transport streamable-http and no bearer token the server exits 1.`;

function validateAllowedPaths(source, parsed) {
  const validEntries =
    Array.isArray(parsed) &&
    parsed.every(
      (entry) =>
        typeof entry === "string" ||
        (entry !== null && typeof entry === "object" && typeof entry.path === "string")
    );
  if (!validEntries) {
    fail(
      `${source} must be a JSON array of strings or { "path", "permissions" } objects, ` +
        `e.g. '[{"path":"F:/data","permissions":"rwd"}]'`
    );
  }
  return parsed;
}

function parseAllowedPaths(source, raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`Invalid JSON in ${source}: ${err.message}`);
  }
  return validateAllowedPaths(source, parsed);
}

function validateHosts(source, parsed) {
  if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === "string" && entry.trim() !== "")) {
    fail(`${source} must be a JSON array of host strings, e.g. '["api.example.com","*.cdn.example.org"]'`);
  }
  return parsed;
}

function parseAllowedHosts(source, raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`Invalid JSON in ${source}: ${err.message}`);
  }
  return validateHosts(source, parsed);
}

/**
 * userAllowedPaths (+ optional networkAllowedHosts) from a JSON config file —
 * a bare array or { "userAllowedPaths": [...], "networkAllowedHosts": [...] }.
 * Read with fs and JSON.parsed as DATA only; the file is never
 * required/imported/executed.
 */
function loadAllowedPathsFile(source, filePath) {
  let raw;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (err) {
    fail(`Cannot read config file from ${source} ("${filePath}"): ${err.message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`Invalid JSON in config file "${filePath}" (${source}): ${err.message}`);
  }
  const entries = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray(parsed.userAllowedPaths)
      ? parsed.userAllowedPaths
      : null;
  if (!entries) {
    fail(
      `Config file "${filePath}" must contain a JSON array of path entries, ` +
        'or an object with a "userAllowedPaths" array'
    );
  }
  validateAllowedPaths(`"userAllowedPaths" in config file "${filePath}"`, entries);

  let hosts = null;
  if (parsed && typeof parsed === "object" && parsed.networkAllowedHosts !== undefined) {
    validateHosts(`"networkAllowedHosts" in config file "${filePath}"`, parsed.networkAllowedHosts);
    hosts = parsed.networkAllowedHosts;
  }
  return { userAllowedPaths: entries, networkAllowedHosts: hosts };
}

function parseCliArgs(argv) {
  const parsed = {
    allowedJson: undefined,
    configPath: undefined,
    toolsetValue: undefined,
    allowedHostsJson: undefined,
    allowAutoPaths: false,
    transport: undefined,
    httpHost: undefined,
    httpPort: undefined,
    bearerToken: undefined,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      // Not connected yet — stdout is safe here.
      console.log(HELP);
      process.exit(0);
    }
    if (arg === "--allowed-paths") {
      parsed.allowedJson = argv[i + 1];
      i += 1;
      if (parsed.allowedJson === undefined) fail("--allowed-paths requires a JSON array value");
    } else if (arg.startsWith("--allowed-paths=")) {
      parsed.allowedJson = arg.slice("--allowed-paths=".length);
    } else if (arg === "--config") {
      parsed.configPath = argv[i + 1];
      i += 1;
      if (parsed.configPath === undefined) fail("--config requires a path to a JSON config file");
    } else if (arg.startsWith("--config=")) {
      parsed.configPath = arg.slice("--config=".length);
    } else if (arg === "--toolset") {
      parsed.toolsetValue = argv[i + 1];
      i += 1;
      if (parsed.toolsetValue === undefined) fail('--toolset requires "primary", "all", or a path to a JSON file of urlNames');
    } else if (arg.startsWith("--toolset=")) {
      parsed.toolsetValue = arg.slice("--toolset=".length);
    } else if (arg === "--allowed-hosts") {
      parsed.allowedHostsJson = argv[i + 1];
      i += 1;
      if (parsed.allowedHostsJson === undefined) fail("--allowed-hosts requires a JSON array of host strings");
    } else if (arg.startsWith("--allowed-hosts=")) {
      parsed.allowedHostsJson = arg.slice("--allowed-hosts=".length);
    } else if (arg === "--allow-auto-paths") {
      parsed.allowAutoPaths = true;
    } else if (arg === "--transport") {
      parsed.transport = argv[i + 1];
      i += 1;
      if (parsed.transport === undefined) fail('--transport requires "stdio" or "streamable-http"');
    } else if (arg.startsWith("--transport=")) {
      parsed.transport = arg.slice("--transport=".length);
    } else if (arg === "--http-host") {
      parsed.httpHost = argv[i + 1];
      i += 1;
      if (parsed.httpHost === undefined) fail("--http-host requires an address");
    } else if (arg.startsWith("--http-host=")) {
      parsed.httpHost = arg.slice("--http-host=".length);
    } else if (arg === "--http-port") {
      parsed.httpPort = argv[i + 1];
      i += 1;
      if (parsed.httpPort === undefined) fail("--http-port requires a number");
    } else if (arg.startsWith("--http-port=")) {
      parsed.httpPort = arg.slice("--http-port=".length);
    } else if (arg === "--bearer-token") {
      parsed.bearerToken = argv[i + 1];
      i += 1;
      if (parsed.bearerToken === undefined) fail("--bearer-token requires a value");
    } else if (arg.startsWith("--bearer-token=")) {
      parsed.bearerToken = arg.slice("--bearer-token=".length);
    } else {
      fail(`Unknown argument "${arg}" (see --help)`);
    }
  }
  return parsed;
}

/**
 * Resolve both gated channels at once. Precedence paths:
 *   paths: --allowed-paths > --config > MNM_ALLOWED_PATHS > MNM_CONFIG >
 *          (auto-safe-paths ONLY with --allow-auto-paths / MNM_ALLOW_AUTO_PATHS —
 *          otherwise FAIL BOOT: the fallback grants full rwdx, an explicit
 *          operator decision, not a silent default)
 *   hosts: --allowed-hosts > --config.networkAllowedHosts > MNM_ALLOWED_HOSTS >
 *          none (fetch-url denies everything — fail-closed)
 */
function resolveConfiguration(cli) {
  let userAllowedPaths = undefined;
  let networkAllowedHosts = undefined;
  let usingAutoPaths = false;

  if (cli.allowedJson !== undefined) {
    log("userAllowedPaths: inline JSON from --allowed-paths");
    userAllowedPaths = parseAllowedPaths("--allowed-paths", cli.allowedJson);
  } else if (cli.configPath !== undefined) {
    log(`userAllowedPaths: config file from --config (${cli.configPath})`);
    const fromFile = loadAllowedPathsFile("--config", cli.configPath);
    userAllowedPaths = fromFile.userAllowedPaths;
    networkAllowedHosts = fromFile.networkAllowedHosts ?? undefined;
  } else if (process.env.MNM_ALLOWED_PATHS) {
    log("userAllowedPaths: inline JSON from MNM_ALLOWED_PATHS");
    userAllowedPaths = parseAllowedPaths("MNM_ALLOWED_PATHS", process.env.MNM_ALLOWED_PATHS);
  } else if (process.env.MNM_CONFIG) {
    log(`userAllowedPaths: config file from MNM_CONFIG (${process.env.MNM_CONFIG})`);
    const fromFile = loadAllowedPathsFile("MNM_CONFIG", process.env.MNM_CONFIG);
    userAllowedPaths = fromFile.userAllowedPaths;
    networkAllowedHosts = fromFile.networkAllowedHosts ?? undefined;
  }

  if (userAllowedPaths === undefined) {
    const autoEnv = ["1", "true", "yes"].includes((process.env.MNM_ALLOW_AUTO_PATHS || "").toLowerCase());
    if (cli.allowAutoPaths || autoEnv) {
      usingAutoPaths = true;
      log("WARNING: no allowed paths configured; --allow-auto-paths/MNM_ALLOW_AUTO_PATHS given.");
      log("WARNING: falling back to the library's auto-detected safe writable paths,");
      log('WARNING: which are granted FULL "rwdx" permissions. See mcp/README.md before trusting this mode.');
    } else {
      fail(
        "Refusing to boot without explicit path grants. Pass --allowed-paths / --config / " +
        "MNM_ALLOWED_PATHS / MNM_CONFIG, or deliberately opt in to the auto-detected " +
        "safe paths (granted FULL rwdx) with --allow-auto-paths / MNM_ALLOW_AUTO_PATHS=1."
      );
    }
  }

  if (cli.allowedHostsJson !== undefined) {
    log("networkAllowedHosts: inline JSON from --allowed-hosts");
    networkAllowedHosts = parseAllowedHosts("--allowed-hosts", cli.allowedHostsJson);
  } else if (networkAllowedHosts === undefined && process.env.MNM_ALLOWED_HOSTS) {
    log("networkAllowedHosts: inline JSON from MNM_ALLOWED_HOSTS");
    networkAllowedHosts = parseAllowedHosts("MNM_ALLOWED_HOSTS", process.env.MNM_ALLOWED_HOSTS);
  }

  if (networkAllowedHosts === undefined) {
    log("NOTE: no network hosts configured (--allowed-hosts / config networkAllowedHosts / MNM_ALLOWED_HOSTS); fetch-url will DENY every request.");
  }

  return { userAllowedPaths, networkAllowedHosts, usingAutoPaths };
}

/**
 * Resolve the tool registration set: "primary" (default), "all", or a path to a
 * JSON file of urlNames (bare array or { "tools": [...] }) — data only, never
 * executed, same philosophy as the allowed-paths config file.
 */
function resolveToolSet(cli) {
  const raw = cli.toolsetValue ?? process.env.MNM_TOOLSET ?? "primary";
  const source = cli.toolsetValue !== undefined ? "--toolset" : process.env.MNM_TOOLSET ? "MNM_TOOLSET" : "default";

  if (raw === "primary") {
    log(`toolset: "primary" (${PRIMARY_TOOL_NAMES.length} curated tools) from ${source}`);
    return { label: "primary", names: PRIMARY_TOOL_NAMES };
  }
  if (raw === "all") {
    log(`toolset: "all" (full catalog) from ${source}`);
    return { label: "all", names: null };
  }

  let parsed;
  try {
    parsed = JSON.parse(readFileSync(raw, "utf8"));
  } catch (err) {
    fail(
      `Cannot load toolset from ${source} ("${raw}"): expected "primary", "all", ` +
        `or a readable JSON file of urlNames (${err.message})`
    );
  }
  const names =
    Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray(parsed.tools)
        ? parsed.tools
        : null;
  if (!names.length || !names.every((name) => typeof name === "string")) {
    fail(`Toolset file "${raw}" must contain a non-empty JSON array of urlName strings, or an object with a "tools" array`);
  }
  log(`toolset: custom file (${names.length} urlNames) from ${source} (${raw})`);
  return { label: `custom(${raw})`, names };
}

/**
 * Filter the descriptor dictionary down to the selected toolset. Fails closed
 * on unknown names (typos must not silently shrink the surface). isSync
 * variants are never registrable (host contract), so requesting one is an
 * unknown name too.
 */
function applyToolSet(tools, toolSet) {
  if (!toolSet.names) return tools;

  const wanted = new Set(toolSet.names);
  const registrable = new Set(
    Object.values(tools).filter((tool) => !tool.isSync).map((tool) => tool.urlName)
  );
  const unknown = [...wanted].filter((name) => !registrable.has(name));
  if (unknown.length) {
    fail(
      `Unknown urlName(s) in toolset ${toolSet.label}: ${unknown.join(", ")}. ` +
        "Refusing to start with a partial or mistyped toolset."
    );
  }

  const selected = {};
  for (const [key, tool] of Object.entries(tools)) {
    if (wanted.has(tool.urlName)) selected[key] = tool;
  }
  return selected;
}

/**
 * SDK >=1.x serializes and validates output schemas as top-level object schemas
 * (structuredContent must be an object). Detects v4 (`_zod.def`) and v3 (`_def`)
 * so a future non-object descriptor degrades gracefully instead of crashing the
 * SDK's normalize step on every call.
 */
function isTopLevelObjectSchema(schema) {
  if (!schema || typeof schema !== "object") return false;
  if (schema._zod) {
    const def = schema._zod.def;
    return !!def && (def.type === "object" || def.shape !== undefined);
  }
  if (schema._def) return schema._def.typeName === "ZodObject" || schema.shape !== undefined;
  return false;
}

/**
 * Library handlers return { content: [{ type: "text", text: <JSON string> }] }.
 * MCP requires structuredContent whenever an outputSchema is declared, so the
 * wrapper parses the JSON text and attaches it (the SDK then validates it).
 * Handler exceptions (e.g. "Denied Access Error") are left to propagate; the
 * SDK converts them into isError results without killing the server.
 */
function buildHandler(tool, attachStructuredContent) {
  if (!attachStructuredContent) {
    return (args, extra) => tool.handler(args ?? {}, extra);
  }
  return async (args, extra) => {
    const result = await tool.handler(args ?? {}, extra);
    if (result && !result.isError && result.structuredContent === undefined) {
      const textPart = Array.isArray(result.content)
        ? result.content.find((part) => part && part.type === "text" && typeof part.text === "string")
        : undefined;
      if (!textPart) {
        throw new Error(`Tool "${tool.urlName}" returned no text content to derive structuredContent from`);
      }
      let parsed;
      try {
        parsed = JSON.parse(textPart.text);
      } catch {
        throw new Error(
          `Tool "${tool.urlName}" returned non-JSON text output; cannot build structuredContent`
        );
      }
      result.structuredContent = parsed;
    }
    return result;
  };
}

function registerTools(server, tools) {
  const groups = new Map();
  let registered = 0;

  for (const tool of Object.values(tools)) {
    if (!tool || typeof tool.urlName !== "string" || typeof tool.handler !== "function") {
      fail(`Invalid tool descriptor encountered (${JSON.stringify(tool && tool.urlName)})`);
    }

    // Host contract (see README "MCP Server Integration"): synchronous variants
    // are skipped; every isSync tool has an async counterpart.
    if (tool.isSync) continue;

    const hasOutputSchema = isTopLevelObjectSchema(tool.outputSchema);
    if (tool.outputSchema && !hasOutputSchema) {
      log(`WARNING: "${tool.urlName}" outputSchema is not a top-level object schema — registered without it`);
    }

    server.registerTool(
      tool.urlName,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        ...(hasOutputSchema ? { outputSchema: tool.outputSchema } : {}),
        // Standard MCP tool annotations (readOnly/destructive/idempotent/openWorld)
        // so clients can auto-allow read-only tools and prompt on destructive ones.
        // A descriptor may override via metadata.annotations; otherwise the central
        // tool-annotations table classifies it (mission #6a).
        annotations: tool.metadata?.annotations ?? annotationsFor(tool.urlName),
        _meta: { group: tool.metadata?.group ?? "uncategorized" }
      },
      buildHandler(tool, hasOutputSchema)
    );

    const groupName = tool.metadata?.group ?? "uncategorized";
    groups.set(groupName, (groups.get(groupName) ?? 0) + 1);
    registered += 1;
  }

  return { registered, groups };
}

/**
 * Standard MCP resources (mission #6c) — read-only state a client can browse
 * WITHOUT a tool call. Everything here is non-secret posture (no bearer token,
 * no file contents beyond permission-gated trees):
 *   mnm://allowed-paths — the active path grants exactly as the permission engine holds them
 *   mnm://config        — versions, transport, active toolset, network grants, grant mode
 *   mnm://tree/{path}   — permission-gated directory tree; `path` is
 *                         encodeURIComponent(absolute dir). Reads re-check the
 *                         grant, so a crafted URI can never escape the allowlist.
 */
function registerResources(server, ctx) {
  const { utils, toolSetLabel, toolsRegistered, transport, networkAllowedHosts, usingAutoPaths } = ctx;

  const jsonResource = (uri, payload) => ({
    contents: [{ uri, mimeType: "application/json", text: JSON.stringify(payload, null, 2) }]
  });

  server.registerResource(
    "allowed-paths",
    "mnm://allowed-paths",
    {
      title: "Granted filesystem paths",
      description: "The active userAllowedPaths grants (path + permission flags) exactly as the permission engine holds them. Nothing outside these paths is reachable by this server."
    },
    async () => jsonResource("mnm://allowed-paths", utils.getUserAllowedPaths())
  );

  server.registerResource(
    "server-config",
    "mnm://config",
    {
      title: "Active server configuration",
      description: "Runtime posture without secrets: versions, transport, active toolset, registered-tool count, network grants (null = fail-closed deny-all), path-grant mode."
    },
    async () => jsonResource("mnm://config", {
      serverName: SERVER_NAME,
      serverVersion: mcpVersion,
      libraryVersion,
      transport,
      toolset: toolSetLabel,
      toolsRegistered,
      networkAllowedHosts: networkAllowedHosts ?? null,
      pathGrantMode: usingAutoPaths ? "auto-safe-paths (FULL rwdx)" : "explicit-grants"
    })
  );

  const treeUriFor = (dir) => `mnm://tree/${encodeURIComponent(dir)}`;
  server.registerResource(
    "directory-tree",
    new ResourceTemplate("mnm://tree/{path}", {
      // Browsable listing: one entry per read-granted path — non-granted paths
      // are never advertised and re-checked on read.
      list: async () => ({
        resources: utils
          .getUserAllowedPaths()
          .filter((grant) => grant.read)
          .map((grant) => ({ uri: treeUriFor(grant.path), name: `tree: ${grant.path}`, mimeType: "application/json" }))
      })
    }),
    {
      title: "Permission-gated directory tree",
      description: "Directory tree without a tool call. {path} = encodeURIComponent(absolute directory). Denied Access on anything outside the grants."
    },
    async (uri, variables) => {
      const dir = decodeURIComponent(String(variables.path ?? ""));
      if (!dir || !utils.checkDirPathPermissions(dir, "read")) {
        throw new McpError(ErrorCode.InvalidParams, `Denied Access Error: read permission denied for "${dir}"`);
      }
      const tree = await utils.tree({ root: dir }); // r-gated + fail-safe caps
      return { contents: [{ uri: uri.toString(), mimeType: "application/json", text: JSON.stringify(tree, null, 2) }] };
    }
  );
}

// Hard ceiling on the size of tools/call argument structures (SDK-side guard
// against pathologically large inputs before any handler runs).
const MAX_TOOL_INPUT_ELEMENTS = 1000;
// Cap on a single streamable-http request body we will buffer+parse (bytes).
const MAX_HTTP_BODY_BYTES = 8 * 1024 * 1024;

// Constant-time string comparison (sha256 to a fixed length first, so differing
// lengths do not leak through timingSafeEqual's equal-length requirement).
function timingSafeStringCompare(a, b) {
  const ha = crypto.createHash("sha256").update(String(a), "utf8").digest();
  const hb = crypto.createHash("sha256").update(String(b), "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Read and JSON-parse a request body, with a hard byte cap. Rejects oversize
// bodies (413) and malformed JSON before any transport sees them.
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;
    req.on("data", (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_HTTP_BODY_BYTES) {
        aborted = true;
        const err = new Error("payload too large");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (aborted) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", (err) => { if (!aborted) reject(err); });
  });
}

// Resolve transport selection + fail-closed auth. Returns the config or exits.
function resolveTransport(cli) {
  const transport = cli.transport ?? process.env.MNM_TRANSPORT ?? "stdio";
  if (transport !== "stdio" && transport !== "streamable-http") {
    fail(`Unknown transport "${transport}" (expected "stdio" or "streamable-http")`);
  }
  if (transport === "stdio") return { transport: "stdio" };

  const bearerToken = cli.bearerToken ?? process.env.MNM_BEARER_TOKEN;
  if (!bearerToken) {
    fail(
      "Refusing to start the streamable-http transport without a bearer token. " +
      "Pass --bearer-token / MNM_BEARER_TOKEN. Every request must carry " +
      "'Authorization: Bearer <token>' — there is no unauthenticated HTTP mode."
    );
  }
  const httpHost = cli.httpHost ?? process.env.MNM_HTTP_HOST ?? "127.0.0.1";
  const portRaw = cli.httpPort ?? process.env.MNM_HTTP_PORT ?? "3000";
  const httpPort = Number(portRaw);
  if (!Number.isInteger(httpPort) || httpPort < 0 || httpPort > 65535) {
    fail(`Invalid --http-port "${portRaw}" (expected 0-65535)`);
  }
  const loopback = httpHost === "127.0.0.1" || httpHost === "localhost" || httpHost === "::1";
  if (!loopback) {
    log(`WARNING: binding to '${httpHost}' — the MCP endpoint is reachable from the network.`);
    log("WARNING: bearer auth is the ONLY guard at this layer; OS-level isolation is the");
    log("WARNING: real security boundary (see mcp/DEPLOYMENT.md). Use TLS in front of it.");
  }
  return { transport: "streamable-http", bearerToken, httpHost, httpPort, loopback };
}

async function serveStdio(makeServer, toolSet, totalDescriptors, selected) {
  const { server, registered, groups } = makeServer();
  await server.connect(new StdioServerTransport());
  log(`ready (stdio) — mcp ${mcpVersion} / library ${libraryVersion}`);
  log(`toolset ${toolSet.label}: selected ${Object.keys(selected).length} of ${totalDescriptors} catalog descriptors; registered ${registered}${totalDescriptors - registered ? ` (${totalDescriptors - registered} not registered: toolset-deselected entries plus the isSync variants the host contract always skips)` : ""}`);
  log("groups:", [...groups.entries()].map(([name, count]) => `${name}=${count}`).join(", "));
  installShutdown({ closeAll: async () => { await server.close(); } });
}

async function serveStreamableHttp(makeServer, transportCfg, toolSet, totalDescriptors, selected) {
  const sessions = new Map(); // sessionId -> { server, transport }
  const bearerExpected = transportCfg.bearerToken;

  const authorize = (req) => {
    const header = req.headers["authorization"] || "";
    const m = /^Bearer\s+(.+)$/i.exec(header);
    return !!m && timingSafeStringCompare(m[1], bearerExpected);
  };

  const sendJson = (res, status, obj, extraHeaders = {}) => {
    const body = JSON.stringify(obj);
    res.writeHead(status, { "content-type": "application/json", ...extraHeaders });
    res.end(body);
  };

  const handler = async (req, res) => {
    try {
      // Fail-closed bearer auth BEFORE any transport/session handling.
      if (!authorize(req)) {
        sendJson(res, 401, { error: "unauthorized" }, { "WWW-Authenticate": "Bearer" });
        return;
      }
      const path = new URL(req.url, "http://localhost").pathname;
      if (path !== "/") {
        sendJson(res, 404, { error: "not found" });
        return;
      }
      const sessionId = req.headers["mcp-session-id"];

      if (req.method === "POST") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, err.statusCode === 413 ? 413 : 400, { error: err.message });
          return;
        }
        if (sessionId && sessions.has(sessionId)) {
          await sessions.get(sessionId).transport.handleRequest(req, res, body);
          return;
        }
        if (sessionId) {
          // known transport shape but unknown/expired id → 404 per the spec
          sendJson(res, 404, { error: "not_found", message: "no such session" });
          return;
        }
        // New session (must be an initialize request) — fresh McpServer + transport.
        const made = makeServer();
        const streamTransport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => crypto.randomUUID(),
          onsessioninitialized: (sid) => {
            sessions.set(sid, { server: made.server, transport: streamTransport });
            log(`session ${sid} opened (${sessions.size} active)`);
          },
          onsessionclosed: (sid) => {
            sessions.delete(sid);
            log(`session ${sid} closed (${sessions.size} active)`);
          },
        });
        await made.server.connect(streamTransport);
        await streamTransport.handleRequest(req, res, body);
        return;
      }

      if (req.method === "GET" || req.method === "DELETE") {
        if (!sessionId || !sessions.has(sessionId)) {
          sendJson(res, 404, { error: "not_found", message: "no such session" });
          return;
        }
        await sessions.get(sessionId).transport.handleRequest(req, res);
        return;
      }

      sendJson(res, 405, { error: "method not allowed" }, { Allow: "GET, POST, DELETE" });
    } catch (err) {
      log("http handler error:", err && err.message);
      if (!res.headersSent) sendJson(res, 500, { error: "internal error" });
    }
  };

  const httpServer = http.createServer(handler);
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(transportCfg.httpPort, transportCfg.httpHost, resolve);
  });
  const addr = httpServer.address();
  const boundPort = addr.port;
  const scheme = "http";
  const hostForUrl = transportCfg.httpHost.includes(":") ? `[${transportCfg.httpHost}]` : transportCfg.httpHost;
  // Machine-readable line the smoke test parses to learn the ephemeral port.
  log(`LISTENING ${transportCfg.httpHost} ${boundPort}`);
  log(`ready (streamable-http) — ${scheme}://${hostForUrl}:${boundPort}/ — mcp ${mcpVersion} / library ${libraryVersion}`);
  const { registered, groups } = makeServer(); // one server used only for the count/log
  log(`toolset ${toolSet.label}: selected ${Object.keys(selected).length} of ${totalDescriptors} catalog descriptors; would register ${registered}`);
  log("groups:", [...groups.entries()].map(([name, count]) => `${name}=${count}`).join(", "));

  installShutdown({
    closeAll: async () => {
      for (const { server, transport } of sessions.values()) {
        await Promise.allSettled([transport.close(), server.close()]);
      }
      sessions.clear();
      await new Promise((r) => { httpServer.closeAllConnections?.(); httpServer.close(r); });
    },
  });
}

function installShutdown({ closeAll }) {
  let closing = false;
  const shutdown = async (signal) => {
    if (closing) {
      log(`${signal} received again — exiting immediately.`);
      process.exit(0);
    }
    closing = true;
    log(`${signal} received — shutting down.`);
    // Safety net: never hang a supervisor waiting on close().
    const killTimer = setTimeout(() => process.exit(0), 5000);
    killTimer.unref?.();
    try {
      await closeAll();
    } catch (err) {
      log("close() error:", err.message);
    }
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const { userAllowedPaths, networkAllowedHosts, usingAutoPaths } = resolveConfiguration(cli);
  const toolSet = resolveToolSet(cli);
  const transportCfg = resolveTransport(cli);

  // The library is the source of truth — build utils/tools/registry exactly as
  // the host contract in docs/mcp.md prescribes, injecting this folder's zod.
  const utils = getUtilities({ userAllowedPaths, networkAllowedHosts });
  const tools = getMcpTools(z, utils);
  initializeCallbackRegistry(utils, tools, z);

  const totalDescriptors = Object.keys(tools).length;
  const selected = applyToolSet(tools, toolSet);

  // Build a fresh McpServer with the selected tools registered. stdio uses one;
  // streamable-http builds one per session (SDK stateful-session model), all
  // sharing the same `selected` descriptor dictionary.
  const makeServer = () => {
    const server = new McpServer(
      { name: SERVER_NAME, version: mcpVersion },
      { maxToolInputElements: MAX_TOOL_INPUT_ELEMENTS }
    );
    const { registered, groups } = registerTools(server, selected);
    // Read-only MCP resources (mission #6c) on every server instance — stdio's
    // single server and each streamable-http session server alike.
    registerResources(server, {
      utils,
      toolSetLabel: toolSet.label,
      toolsRegistered: registered,
      transport: transportCfg.transport,
      networkAllowedHosts,
      usingAutoPaths
    });
    return { server, registered, groups };
  };

  if (transportCfg.transport === "stdio") {
    await serveStdio(makeServer, toolSet, totalDescriptors, selected);
  } else {
    await serveStreamableHttp(makeServer, transportCfg, toolSet, totalDescriptors, selected);
  }
}

main().catch((error) => {
  log("Fatal error:", error);
  process.exit(1);
});
