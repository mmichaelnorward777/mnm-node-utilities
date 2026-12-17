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
 * NOTE: stdout is reserved for JSON-RPC; every log line here goes to stderr.
 */

import { readFileSync } from "node:fs";
import process from "node:process";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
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
  -h, --help               Show this help

Environment:
  MNM_ALLOWED_PATHS        Same JSON as --allowed-paths
  MNM_CONFIG               Same file path as --config
  MNM_TOOLSET              Same value as --toolset
  MNM_ALLOWED_HOSTS        Same JSON as --allowed-hosts
  MNM_ALLOW_AUTO_PATHS     Set to "1"/"true" to enable the auto-paths fallback

Precedence: --allowed-paths > --config > MNM_ALLOWED_PATHS > MNM_CONFIG;
--allowed-hosts > --config (networkAllowedHosts) > MNM_ALLOWED_HOSTS;
--toolset > MNM_TOOLSET (default: "primary").
With no allowed paths and no --allow-auto-paths the server exits 1 — the
auto-detected fallback grants FULL rwdx and must be an operator decision.`;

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

  return { userAllowedPaths, networkAllowedHosts };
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

// Hard ceiling on the size of tools/call argument structures (SDK-side guard
// against pathologically large inputs before any handler runs).
const MAX_TOOL_INPUT_ELEMENTS = 1000;

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const { userAllowedPaths, networkAllowedHosts } = resolveConfiguration(cli);
  const toolSet = resolveToolSet(cli);

  // The library is the source of truth — build utils/tools/registry exactly as
  // the host contract in docs/mcp.md prescribes, injecting this folder's zod.
  const utils = getUtilities({ userAllowedPaths, networkAllowedHosts });
  const tools = getMcpTools(z, utils);
  initializeCallbackRegistry(utils, tools, z);

  const totalDescriptors = Object.keys(tools).length;
  const selected = applyToolSet(tools, toolSet);

  const server = new McpServer(
    { name: SERVER_NAME, version: mcpVersion },
    { maxToolInputElements: MAX_TOOL_INPUT_ELEMENTS }
  );
  const { registered, groups } = registerTools(server, selected);

  await server.connect(new StdioServerTransport());

  log(`ready (stdio) — mcp ${mcpVersion} / library ${libraryVersion}`);
  log(`toolset ${toolSet.label}: selected ${Object.keys(selected).length} of ${totalDescriptors} catalog descriptors; registered ${registered}${totalDescriptors - registered ? ` (${totalDescriptors - registered} not registered: toolset-deselected entries plus the isSync variants the host contract always skips)` : ""}`);
  log("groups:", [...groups.entries()].map(([name, count]) => `${name}=${count}`).join(", "));

  // Graceful shutdown: on SIGINT/SIGTERM close the transport/server, exit 0.
  // A second signal exits immediately (stuck transport must not hang a supervisor).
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
      await server.close();
    } catch (err) {
      log("close() error:", err.message);
    }
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  log("Fatal error:", error);
  process.exit(1);
});
