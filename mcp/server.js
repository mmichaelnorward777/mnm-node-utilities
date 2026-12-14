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
 *   --toolset <name|path>      "primary" (default: curated 33-tool set),
 *                              "all" (full catalog minus isSync host-contract skips),
 *                              or a path to a JSON file listing urlNames
 *                              (bare array or { "tools": [...] })
 *   MNM_TOOLSET=<name|path>    Same values, via environment variable
 *
 * Configuration — sets the library's userAllowedPaths (highest priority first):
 *   --allowed-paths <json>     Inline JSON array of { path, permissions } (or plain path strings)
 *   --config <path>            JSON file: bare array, or { "userAllowedPaths": [...] }
 *   MNM_ALLOWED_PATHS=<json>   Same inline JSON as --allowed-paths
 *   MNM_CONFIG=<path>          Same file format as --config
 *   (none)                     Falls back to the library's auto-detected safe writable
 *                              paths, which are granted FULL "rwdx" permissions — see
 *                              mcp/README.md for the security warning.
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

Options:
  --allowed-paths <json>   Inline JSON array of allowed path entries, e.g.
                           '[{"path":"F:/data","permissions":"rwd"}]'
                           (permissions letters: r ead, w rite, d elete, x =execute;
                           a plain string entry is treated as read-only by the library)
  --config <path>          JSON config file with the same entries, either a bare array
                           or an object: { "userAllowedPaths": [...] }
                           Parsed as data only — the file is never executed.
  --toolset <name|path>    Tool registration set: "primary" (DEFAULT — curated 33-tool
                           set for agents), "all" (entire catalog, 105 async tools,
                           includes the callback/registry tools), or a path to a JSON
                           file of urlNames (bare array or { "tools": [...] }).
  -h, --help               Show this help

Environment:
  MNM_ALLOWED_PATHS        Same JSON as --allowed-paths
  MNM_CONFIG               Same file path as --config
  MNM_TOOLSET              Same value as --toolset

Precedence: --allowed-paths > --config > MNM_ALLOWED_PATHS > MNM_CONFIG;
--toolset > MNM_TOOLSET (default: "primary").
When no allowed paths are provided, the library auto-detects safe writable
locations (home, app data, secondary drives/volumes) and grants them FULL rwdx
access. Prefer explicit allowed paths in production — see mcp/README.md.`;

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

/**
 * userAllowedPaths from a JSON config file — a bare array or
 * { "userAllowedPaths": [...] }. Read with fs and JSON.parsed as DATA only;
 * the file is never required/imported/executed.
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
  return validateAllowedPaths(`"userAllowedPaths" in config file "${filePath}"`, entries);
}

function parseCliArgs(argv) {
  const parsed = { allowedJson: undefined, configPath: undefined, toolsetValue: undefined };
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
    } else {
      fail(`Unknown argument "${arg}" (see --help)`);
    }
  }
  return parsed;
}

function resolveAllowedPaths(cli) {
  // Precedence: explicit inline beats explicit file; both beat their env twins.
  if (cli.allowedJson !== undefined) {
    log("userAllowedPaths: inline JSON from --allowed-paths");
    return parseAllowedPaths("--allowed-paths", cli.allowedJson);
  }
  if (cli.configPath !== undefined) {
    log(`userAllowedPaths: config file from --config (${cli.configPath})`);
    return loadAllowedPathsFile("--config", cli.configPath);
  }
  if (process.env.MNM_ALLOWED_PATHS) {
    log("userAllowedPaths: inline JSON from MNM_ALLOWED_PATHS");
    return parseAllowedPaths("MNM_ALLOWED_PATHS", process.env.MNM_ALLOWED_PATHS);
  }
  if (process.env.MNM_CONFIG) {
    log(`userAllowedPaths: config file from MNM_CONFIG (${process.env.MNM_CONFIG})`);
    return loadAllowedPathsFile("MNM_CONFIG", process.env.MNM_CONFIG);
  }

  log("WARNING: no allowed paths configured (--allowed-paths / --config / MNM_ALLOWED_PATHS / MNM_CONFIG).");
  log("WARNING: falling back to the library's auto-detected safe writable paths,");
  log('WARNING: which are granted FULL "rwdx" permissions. See mcp/README.md before trusting this mode.');
  return undefined;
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

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const userAllowedPaths = resolveAllowedPaths(cli);
  const toolSet = resolveToolSet(cli);

  // The library is the source of truth — build utils/tools/registry exactly as
  // the host contract in docs/mcp.md prescribes, injecting this folder's zod.
  const utils = getUtilities({ userAllowedPaths });
  const tools = getMcpTools(z, utils);
  initializeCallbackRegistry(utils, tools, z);

  const totalDescriptors = Object.keys(tools).length;
  const selected = applyToolSet(tools, toolSet);

  const server = new McpServer({ name: SERVER_NAME, version: mcpVersion });
  const { registered, groups } = registerTools(server, selected);

  await server.connect(new StdioServerTransport());

  log(`ready (stdio) — mcp ${mcpVersion} / library ${libraryVersion}`);
  log(`toolset ${toolSet.label}: selected ${Object.keys(selected).length} of ${totalDescriptors} catalog descriptors; registered ${registered}${totalDescriptors - registered ? ` (${totalDescriptors - registered} not registered: toolset-deselected entries plus the 11 isSync variants the host contract always skips)` : ""}`);
  log("groups:", [...groups.entries()].map(([name, count]) => `${name}=${count}`).join(", "));
}

main().catch((error) => {
  log("Fatal error:", error);
  process.exit(1);
});
