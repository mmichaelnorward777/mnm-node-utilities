/**
 * End-to-end smoke test for the standalone MCP server.
 *
 * Spawns `mcp/server.js` over stdio using the SDK client (equivalent to running
 * an MCP client such as the Inspector) and verifies:
 *   1. DEFAULT toolset is the curated primary set (33 urlNames, exact match)
 *   2. tools/list metadata (outputSchema publication, _meta.group, isSync skips)
 *   3. primary-set tool calls: get-offset-minutes-for-timezone structured content,
 *      check-dir-path-permissions true/false, url-to-query-string-object
 *      object/null shapes, permission-denied read-file
 *   4. --toolset all: 105 registered, callback registry lifecycle
 *      (register → list → get-status → clear), date-time-object structured content
 *   5. MNM_TOOLSET env var
 *   6. custom toolset JSON file (bare array of urlNames)
 *   7. configuration channels: --allowed-paths, --config (object form),
 *      MNM_CONFIG (bare-array form), plus file failure modes (missing / non-array)
 *   8. toolset failure modes: unknown value / unknown urlName → exit 1
 *
 * Run:  npm test   (from the mcp/ folder)
 */

import process from "node:process";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { PRIMARY_TOOL_NAMES } from "../tools/primary-reduced.js";

const SERVER_PATH = fileURLToPath(new URL("../server.js", import.meta.url));
const posix = (p) => p.replace(/\\/g, "/");

// A directory that exists in the repo and is safe to grant rwd on.
const SAMPLE_DIR = posix(fileURLToPath(new URL("../../test/sample-directory/", import.meta.url)));
// A file OUTSIDE the allowed directory, used for the permission-denied case.
const OUTSIDE_FILE = posix(fileURLToPath(new URL("../../package.json", import.meta.url)));

let passed = 0;
let failed = 0;
function ok(condition, label, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function spawnServer({ args = [], env = {} } = {}) {
  return new StdioClientTransport({
    command: process.execPath,
    args: [SERVER_PATH, ...args],
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, MNM_ALLOWED_PATHS: undefined, MNM_TOOLSET: undefined, ...env },
    stderr: "inherit"
  });
}

async function withServer(options, fn) {
  const transport = spawnServer(options);
  const client = new Client({ name: "smoke-client", version: "1.0.0" });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

const textOf = (result) =>
  (result?.content ?? []).filter((c) => c?.type === "text").map((c) => c.text).join("\n");

async function main() {
  const allowedPathsJson = JSON.stringify([{ path: SAMPLE_DIR, permissions: "rwd" }]);
  const sampleNoSlash = SAMPLE_DIR.replace(/\/+$/, "");
  const configuresSampleDir = (list) =>
    list.some((p) => posix(p.path).replace(/\/+$/, "") === sampleNoSlash && p.read === true && p.write === true && p.delete === true);

  console.log(`sample dir (allowed rwd): ${SAMPLE_DIR}`);
  console.log(`outside file (denied):    ${OUTSIDE_FILE}\n`);

  // ---- Primary run: config via env, DEFAULT toolset ------------------------
  await withServer({ env: { MNM_ALLOWED_PATHS: allowedPathsJson } }, async (client) => {
    const { tools } = await client.listTools();
    const names = new Set(tools.map((t) => t.name));
    console.log(`[tools/list] ${tools.length} tools registered (default toolset)`);

    // 1. default is the exact curated primary set
    ok(
      JSON.stringify([...names].sort()) === JSON.stringify([...PRIMARY_TOOL_NAMES].sort()),
      "default toolset registers EXACTLY the primary-reduced list",
      `got ${tools.length}: ${[...names].filter((n) => !PRIMARY_TOOL_NAMES.includes(n)).join(",") || "+"} missing: ${PRIMARY_TOOL_NAMES.filter((n) => !names.has(n)).join(",") || "+"}`
    );

    // 2. registration metadata
    const listedTool = tools.find((t) => t.name === "get-offset-minutes-for-timezone");
    ok(!!listedTool?.outputSchema, "tools publish their outputSchema");
    ok(listedTool?._meta?.group === "date-utillities", "metadata.group exposed via _meta");
    ok(!names.has("readdir-sync"), "isSync variant readdir-sync NOT registered");

    // 3. excluded from the default surface
    ok(!names.has("list-callbacks"), "callback subsystem excluded by default");
    ok(!names.has("to-capitalize"), "pure-string utility excluded");
    ok(!names.has("date-time-object"), "redundant date formatter excluded");

    // 4. primary-set calls
    const tz = await client.callTool({ name: "get-offset-minutes-for-timezone", arguments: { timeZone: "UTC" } });
    ok(tz.structuredContent?.result === 0, "get-offset-minutes-for-timezone (UTC) → 0 with structuredContent", textOf(tz));

    const inside = posix(`${SAMPLE_DIR}some-scratch-dir`);
    const yes = await client.callTool({ name: "check-dir-path-permissions", arguments: { dirPath: inside, permissionType: "write" } });
    ok(yes.structuredContent?.result === true, "permission true inside allowed dir", textOf(yes));
    const no = await client.callTool({ name: "check-dir-path-permissions", arguments: { dirPath: OUTSIDE_FILE, permissionType: "read" } });
    ok(no.structuredContent?.result === false, "permission false outside allowed dir", textOf(no));

    const denied = await client.callTool({ name: "read-file", arguments: { path: OUTSIDE_FILE } });
    ok(denied.isError === true, "read-file outside allowed paths returns isError");
    ok(textOf(denied).includes("Denied Access Error"), "denied message is the library's Denied Access Error", textOf(denied));

    const parsed = await client.callTool({
      name: "url-to-query-string-object",
      arguments: { urlString: "https://example.com/a/b?x=1&y=2" }
    });
    ok(parsed.isError !== true, "url-to-query-string-object succeeds", textOf(parsed));
    ok(parsed.structuredContent?.result?.queryObject?.x === "1", "query params parsed into structuredContent", textOf(parsed));

    const nullOut = await client.callTool({ name: "url-to-query-string-object", arguments: { urlString: "not a url" } });
    ok(nullOut.isError !== true, "invalid URL does not error the call", textOf(nullOut));
    ok(nullOut.structuredContent?.result === null, "invalid URL returns null result (nullable schema)", textOf(nullOut));
  });

  // ---- --toolset all: full catalog + callback registry lifecycle -----------
  console.log("\n[toolset: all]");
  await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", "all"] }, async (client) => {
    const { tools } = await client.listTools();
    const names = new Set(tools.map((t) => t.name));
    console.log(`[tools/list] ${tools.length} tools registered (--toolset all)`);
    ok(tools.length === 105, "all: 105 async tools registered", `got ${tools.length}`);
    ok(names.has("register-callback") && names.has("clear-callback-registry"), "all: registry tools present");
    ok(names.has("to-capitalize") && names.has("mime-types"), "all: dropped-by-primary tools present");
    ok(!names.has("readdir-sync"), "all: isSync skips still apply");

    const dto = await client.callTool({ name: "date-time-object", arguments: { date: "2026-05-05T12:00:00" } });
    const r = dto.structuredContent?.result ?? {};
    ok(
      r.day === "Tuesday" && r.month === "May" && r.year === 2026 && r.date === 5,
      "all: date-time-object structured content correct",
      JSON.stringify(r)
    );

    const reg = await client.callTool({ name: "register-callback", arguments: { id: "smoke-condition", fnCode: "async () => true" } });
    ok(reg.structuredContent?.result?.registered === true, "all: register-callback registered", textOf(reg));
    const list1 = await client.callTool({ name: "list-callbacks", arguments: {} });
    ok((list1.structuredContent?.result ?? []).includes("smoke-condition"), "all: list-callbacks contains new id");
    const status = await client.callTool({ name: "get-callback-status", arguments: { id: "smoke-condition" } });
    ok(status.structuredContent?.result?.registered === true, "all: get-callback-status reports registered");
    const cleared = await client.callTool({ name: "clear-callback-registry", arguments: {} });
    ok((cleared.structuredContent?.result?.clearedCount ?? 0) >= 1, "all: clear-callback-registry cleared >=1");
    const list2 = await client.callTool({ name: "list-callbacks", arguments: {} });
    ok((list2.structuredContent?.result ?? []).length === 0, "all: registry empty after clear");
  });

  // ---- MNM_TOOLSET env var --------------------------------------------------
  console.log("\n[toolset: MNM_TOOLSET=primary via env]");
  await withServer(
    { env: { MNM_ALLOWED_PATHS: allowedPathsJson, MNM_TOOLSET: "primary" } },
    async (client) => {
      const { tools } = await client.listTools();
      ok(tools.length === PRIMARY_TOOL_NAMES.length, "MNM_TOOLSET env honored", `got ${tools.length}`);
    }
  );

  // ---- Custom toolset JSON file ---------------------------------------------
  console.log("\n[toolset: custom JSON file]");
  const customSetPath = fileURLToPath(new URL(`./.tmp-toolset-${process.pid}.json`, import.meta.url));
  writeFileSync(customSetPath, JSON.stringify(["generate-uuid", "read-file"]));
  try {
    await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", customSetPath] }, async (client) => {
      const { tools } = await client.listTools();
      ok(
        tools.length === 2 && new Set(tools.map((t) => t.name)).has("generate-uuid"),
        "custom toolset file registers exactly its names",
        JSON.stringify(tools.map((t) => t.name))
      );
      const uuid = await client.callTool({ name: "generate-uuid", arguments: {} });
      ok(typeof uuid.structuredContent?.result === "string" && uuid.structuredContent.result.length > 0, "custom-set tool callable");
    });
  } finally {
    unlinkSync(customSetPath);
  }

  // ---- allowed-paths channels: CLI arg / --config / MNM_CONFIG --------------
  console.log("\n[cli config run]");
  await withServer({ args: ["--allowed-paths", allowedPathsJson] }, async (client) => {
    const paths = await client.callTool({ name: "get-user-allowed-paths", arguments: {} });
    ok(configuresSampleDir(paths.structuredContent?.result ?? []), "--allowed-paths configured the permission set", JSON.stringify(paths.structuredContent?.result));
  });

  console.log("\n[config-file run: --config]");
  const objectConfigPath = fileURLToPath(new URL(`./.tmp-config-object-${process.pid}.json`, import.meta.url));
  writeFileSync(objectConfigPath, JSON.stringify({ userAllowedPaths: [{ path: SAMPLE_DIR, permissions: "rwd" }] }));
  try {
    await withServer({ args: ["--config", objectConfigPath] }, async (client) => {
      const paths = await client.callTool({ name: "get-user-allowed-paths", arguments: {} });
      ok(configuresSampleDir(paths.structuredContent?.result ?? []), "--config file configured the permission set", JSON.stringify(paths.structuredContent?.result));
    });

    console.log("\n[config-file run: MNM_CONFIG, bare array]");
    const arrayConfigPath = fileURLToPath(new URL(`./.tmp-config-array-${process.pid}.json`, import.meta.url));
    writeFileSync(arrayConfigPath, JSON.stringify([{ path: SAMPLE_DIR, permissions: "rwd" }]));
    try {
      await withServer({ env: { MNM_CONFIG: arrayConfigPath } }, async (client) => {
        const paths = await client.callTool({ name: "get-user-allowed-paths", arguments: {} });
        ok(configuresSampleDir(paths.structuredContent?.result ?? []), "MNM_CONFIG file configured the permission set", JSON.stringify(paths.structuredContent?.result));
      });
    } finally {
      unlinkSync(arrayConfigPath);
    }

    // ---- config file failure modes ------------------------------------------
    console.log("\n[config-file failure modes]");
    const notFound = spawnSync(process.execPath, [SERVER_PATH, "--config", fileURLToPath(new URL("./definitely-missing-config.json", import.meta.url))], { encoding: "utf8" });
    ok(notFound.status === 1 && (notFound.stderr || "").includes("Cannot read config file"), "missing config file exits with error", notFound.stderr);

    const badShapePath = fileURLToPath(new URL(`./.tmp-config-bad-${process.pid}.json`, import.meta.url));
    writeFileSync(badShapePath, "42");
    try {
      const badShape = spawnSync(process.execPath, [SERVER_PATH, "--config", badShapePath], { encoding: "utf8" });
      ok(badShape.status === 1 && (badShape.stderr || "").includes("must contain a JSON array"), "non-array config file exits with error", badShape.stderr);
    } finally {
      unlinkSync(badShapePath);
    }
  } finally {
    unlinkSync(objectConfigPath);
  }

  // ---- toolset failure modes -------------------------------------------------
  console.log("\n[toolset failure modes]");
  const bogus = spawnSync(process.execPath, [SERVER_PATH, "--toolset", "definitely-not-a-toolset"], { encoding: "utf8" });
  ok(bogus.status === 1 && (bogus.stderr || "").includes("Cannot load toolset"), "unknown toolset value exits with error", bogus.stderr);

  const badToolsetPath = fileURLToPath(new URL(`./.tmp-toolset-bad-${process.pid}.json`, import.meta.url));
  writeFileSync(badToolsetPath, JSON.stringify(["generate-uuid", "no-such-tool-xyz"]));
  try {
    const unknownName = spawnSync(process.execPath, [SERVER_PATH, "--toolset", badToolsetPath], { encoding: "utf8" });
    ok(unknownName.status === 1 && (unknownName.stderr || "").includes("Unknown urlName"), "unknown urlName in toolset file exits with error", unknownName.stderr);
  } finally {
    unlinkSync(badToolsetPath);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed === 0 ? 0 : 1;
}

const guard = setTimeout(() => {
  console.error("TIMEOUT after 90s");
  process.exit(1);
}, 90000);
guard.unref?.();

main().catch((err) => {
  console.error("Smoke run crashed:", err);
  process.exit(1);
});
