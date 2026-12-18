/**
 * End-to-end smoke test for the standalone MCP server.
 *
 * Spawns `mcp/server.js` over stdio using the SDK client (equivalent to running
 * an MCP client such as the Inspector) and verifies:
 *   1. DEFAULT toolset is the curated primary set (exact match) — including the
 *      2026-12-16 swaps (spawn-on-child-process demoted; search/append/glob/
 *      hash-file/git-read-only promoted; fetch-url opt-in only)
 *   2. tools/list metadata (outputSchema publication, _meta.group, isSync skips)
 *   3. primary-set tool calls incl. append/search-truncation/hash known vector/
 *      git read-only allow+block, permission-denied read-file
 *   4. --toolset all: 149 registered, callback registry lifecycle
 *      (register → list → get-status → clear), date-time-object content, base64
 *   5. MNM_TOOLSET env var
 *   6. custom toolset JSON file (bare array of urlNames)
 *   7. configuration channels: --allowed-paths, --config (object form +
 *      networkAllowedHosts key), MNM_CONFIG (bare-array form), file failure modes
 *   8. boot fails closed without path grants unless --allow-auto-paths
 *   9. maxToolInputElements guard (oversized tools/call args → InvalidParams,
 *      server survives)
 *  10. toolset failure modes: unknown value / unknown urlName → exit 1
 *  11. fetch-url host gating over the wire (loopback allow/deny/redirect-escape)
 *  12. transport streamable-http + bearer auth (boot fails closed without a token;
 *      401 without/with-wrong token; real SDK StreamableHTTP client connects,
 *      lists primary, calls a tool) — mission 2h
 *  13. graceful shutdown on SIGINT (POSIX only — Windows cannot deliver it)
 *
 * Run:  npm test   (from the mcp/ folder)
 */

import process from "node:process";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawnSync, spawn } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { PRIMARY_TOOL_NAMES } from "../tools/primary-reduced.js";

const SERVER_PATH = fileURLToPath(new URL("../server.js", import.meta.url));
const posix = (p) => p.replace(/\\/g, "/");

// A directory that exists in the repo and is safe to grant rwd on.
const SAMPLE_DIR = posix(fileURLToPath(new URL("../../test/sample-directory/", import.meta.url)));
// The repo root, granted READ-ONLY for the git-read-only tool checks.
const REPO_ROOT = posix(fileURLToPath(new URL("../..", import.meta.url)));
// A file OUTSIDE every granted path, used for the permission-denied case.
const OUTSIDE_FILE = posix(path.join(os.tmpdir(), `mnm-mcp-smoke-outside-${process.pid}.txt`));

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

// Env copy with the config channels REMOVED (spawnSync boot-failure checks).
function cleanSpawnEnv() {
  const env = { ...process.env };
  delete env.MNM_ALLOWED_PATHS;
  delete env.MNM_CONFIG;
  delete env.MNM_TOOLSET;
  delete env.MNM_ALLOWED_HOSTS;
  delete env.MNM_ALLOW_AUTO_PATHS;
  return env;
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
  const allowedPathsJson = JSON.stringify([
    { path: SAMPLE_DIR, permissions: "rwd" },
    { path: REPO_ROOT, permissions: "r" } // for the git-read-only checks
  ]);
  const sampleNoSlash = SAMPLE_DIR.replace(/\/+$/, "");
  const configuresSampleDir = (list) =>
    list.some((p) => posix(p.path).replace(/\/+$/, "") === sampleNoSlash && p.read === true && p.write === true && p.delete === true);

  console.log(`sample dir (allowed rwd): ${SAMPLE_DIR}`);
  console.log(`repo root (allowed r):    ${REPO_ROOT}`);
  console.log(`outside file (denied):    ${OUTSIDE_FILE}\n`);

  // Scratch files created under SAMPLE_DIR for the append/search/hash checks.
  const scratch = {
    append: posix(`${SAMPLE_DIR}smoke-append-${process.pid}.txt`),
    search: posix(`${SAMPLE_DIR}smoke-search-${process.pid}.txt`),
    hash: posix(`${SAMPLE_DIR}smoke-hash-${process.pid}.txt`),
  };
  const writeScratch = () => {
    writeFileSync(scratch.hash, "abc");
    writeFileSync(scratch.search, Array.from({ length: 10 }, (_, i) => `needle line ${i}`).join("\n"));
  };
  const cleanScratch = () => {
    for (const f of Object.values(scratch)) {
      try { unlinkSync(f); } catch { /* already gone */ }
    }
  };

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

    // 2b. MCP tool annotations (mission #6a) — clients key auto-allow/prompt off these
    const ann = (n) => tools.find((t) => t.name === n)?.annotations;
    ok(ann("read-file")?.readOnlyHint === true, "annotation: read-file readOnlyHint=true", JSON.stringify(ann("read-file")));
    ok(ann("search-in-files")?.readOnlyHint === true, "annotation: search-in-files readOnlyHint=true", JSON.stringify(ann("search-in-files")));
    ok(ann("git-read-only")?.readOnlyHint === true && ann("git-read-only")?.destructiveHint !== true, "annotation: git-read-only readOnly, not destructive", JSON.stringify(ann("git-read-only")));
    ok(ann("generate-uuid")?.readOnlyHint === true && ann("generate-uuid")?.destructiveHint !== true, "annotation: generate-uuid readOnly, not destructive", JSON.stringify(ann("generate-uuid")));
    ok(ann("delete-file")?.destructiveHint === true && ann("delete-file")?.readOnlyHint === false, "annotation: delete-file destructive, not readOnly", JSON.stringify(ann("delete-file")));
    ok(ann("write-file")?.destructiveHint === true && ann("write-file")?.idempotentHint === false, "annotation: write-file destructive + idempotentHint=false", JSON.stringify(ann("write-file")));
    ok(ann("append-file")?.destructiveHint === true, "annotation: append-file destructive", JSON.stringify(ann("append-file")));
    ok(ann("run-system-command")?.openWorldHint === true && ann("run-system-command")?.destructiveHint === true, "annotation: run-system-command destructive + openWorld", JSON.stringify(ann("run-system-command")));
    // readOnly compute tools must NOT carry an openWorldHint (lean payload + honest)
    ok(ann("get-offset-minutes-for-timezone")?.openWorldHint === undefined, "annotation: pure compute omits openWorldHint", JSON.stringify(ann("get-offset-minutes-for-timezone")));

    // 3. excluded from the default surface
    ok(!names.has("list-callbacks"), "callback subsystem excluded by default");
    ok(!names.has("to-capitalize"), "pure-string utility excluded");
    ok(!names.has("date-time-object"), "redundant date formatter excluded");
    ok(!names.has("spawn-on-child-process"), "spawn-on-child-process demoted to opt-in (2026-12-16)");
    ok(!names.has("fetch-url"), "fetch-url is opt-in only (operators enable it with hosts granted)");
    ok(!names.has("hash-string"), "hash-string lives in the secondary set");

    // 3b. 2026-12-16 promotions present
    for (const name of ["search-in-files", "find-files-by-pattern", "append-file", "hash-file", "git-read-only"]) {
      ok(names.has(name), `primary set includes ${name}`);
    }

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

    // 4c. new stats/data tools now in the primary set, over the wire
    const st = await client.callTool({ name: "statistics", arguments: { values: [1, 2, 3, 4, 5] } });
    ok(st.structuredContent?.result?.mean === 3 && st.structuredContent?.result?.count === 5, "statistics mean/count over MCP", textOf(st));
    const se = await client.callTool({ name: "shannon-entropy", arguments: { str: "ab" } });
    ok(se.structuredContent?.result === 1, "shannon-entropy 'ab' = 1 bit over MCP", textOf(se));
    const gb = await client.callTool({ name: "group-by", arguments: { items: [{ k: "a" }, { k: "b" }, { k: "a" }], key: "k" } });
    ok((gb.structuredContent?.result?.a ?? []).length === 2, "group-by groups by field over MCP", textOf(gb));
    const jn = await client.callTool({ name: "join", arguments: { left: [{ id: 1, x: "a" }], right: [{ id: 1, y: "z" }], on: "id" } });
    ok(jn.structuredContent?.result?.[0]?.y === "z", "join merges on key over MCP", textOf(jn));
    const cmp = await client.callTool({ name: "compact", arguments: { value: { a: 1, b: null, c: { d: null } } } });
    ok(JSON.stringify(cmp.structuredContent?.result) === JSON.stringify({ a: 1, c: {} }), "compact prunes nulls over MCP", textOf(cmp));

    // 4d. mission #7 date-arithmetic tools, now in the primary set, over the wire
    const addSub = await client.callTool({ name: "add-subtract-date", arguments: { date: "2026-03-28T09:00:00", amount: 1, unit: "day", timeZone: "Europe/Dublin" } });
    const asr = addSub.structuredContent?.result ?? {};
    ok(asr.statusOk === true && asr.iso === "2026-03-29T08:00:00.000Z" && asr.local?.hours === 9,
      "add-subtract-date preserves wall time across spring-forward over MCP", textOf(addSub));
    const gap = await client.callTool({ name: "add-subtract-date", arguments: { date: "2026-03-28T01:30:00", amount: 1, unit: "day", timeZone: "Europe/Dublin" } });
    ok(gap.structuredContent?.result?.timeOfDayExisted === false && gap.structuredContent?.result?.local?.hours === 2,
      "add-subtract-date normalizes a DST-gap time forward over MCP", textOf(gap));
    const bdays = await client.callTool({ name: "add-business-days", arguments: { date: "2026-12-24T09:00:00", days: 1, holidays: ["2026-12-25"], timeZone: "UTC" } });
    ok(bdays.structuredContent?.result?.local?.day === 28 && bdays.structuredContent?.result?.local?.dayName === "Monday",
      "add-business-days skips weekend+holiday over MCP", textOf(bdays));
    const nr = await client.callTool({ name: "next-runs", arguments: { expression: "30 1 * * *", timeZone: "Europe/Dublin", count: 2, after: "2026-03-28T00:00:00Z" } });
    const nrr = nr.structuredContent?.result ?? {};
    ok(nrr.statusOk === true && nrr.runs?.length === 2 && nrr.runs[1].local?.day === 30,
      "next-runs skips the spring-forward-gap label over MCP", textOf(nr));
    const nrBad = await client.callTool({ name: "next-runs", arguments: { expression: "not cron", timeZone: "UTC", count: 1 } });
    ok(nrBad.isError !== true && nrBad.structuredContent?.result?.statusOk === false && nrBad.structuredContent.result.runs.length === 0,
      "next-runs returns statusOk:false (not isError) for a bad expression", textOf(nrBad));

    // 4e. mission #8 semver tools, now in the primary set, over the wire
    const cv = await client.callTool({ name: "compare-versions", arguments: { a: "1.0.0-beta", b: "1.0.0" } });
    ok(cv.structuredContent?.result?.statusOk === true && cv.structuredContent.result.result === -1,
      "compare-versions: prerelease < release over MCP", textOf(cv));
    const satOk = await client.callTool({ name: "satisfies-range", arguments: { version: "1.8.9", range: "^1.2.3" } });
    ok(satOk.structuredContent?.result?.satisfied === true, "satisfies-range ^1.2.3 has 1.8.9 over MCP", textOf(satOk));
    const satPre = await client.callTool({ name: "satisfies-range", arguments: { version: "1.2.4-beta", range: "^1.2.3" } });
    ok(satPre.structuredContent?.result?.satisfied === false,
      "satisfies-range: prerelease tuple rule over MCP (1.2.4-beta ∉ ^1.2.3)", textOf(satPre));
    const satBad = await client.callTool({ name: "satisfies-range", arguments: { version: "1.0.0", range: "not-a-range" } });
    ok(satBad.isError !== true && satBad.structuredContent?.result?.statusOk === false,
      "satisfies-range returns statusOk:false (not isError) for a malformed range", textOf(satBad));

    // 4f. mission #12 strip-html, now in the primary set, over the wire
    const strip = await client.callTool({ name: "strip-html", arguments: { html: "<p>Hi <b>there</b></p><script>x</script><!--c-->&amp;" } });
    ok(strip.structuredContent?.result === "Hi there\n&",
      "strip-html extracts text (markup/script/comment dropped, entity decoded)", JSON.stringify(strip.structuredContent));

    // 4b. new-capability calls over the wire
    try {
      writeScratch();

      await client.callTool({ name: "write-file", arguments: { path: scratch.append, content: "line1\n" } });
      const app = await client.callTool({ name: "append-file", arguments: { path: scratch.append, content: "line2\n" } });
      ok(app.structuredContent?.result?.status === "success", "append-file succeeds", textOf(app));
      const back = await client.callTool({ name: "read-file", arguments: { path: scratch.append } });
      ok(back.structuredContent?.result?.data === "line1\nline2\n", "append-file round-trip content", textOf(back));

      const search = await client.callTool({
        name: "search-in-files",
        arguments: { path: SAMPLE_DIR, pattern: "needle", filePattern: `smoke-search-${process.pid}.txt`, maxMatches: 4 }
      });
      const sr = search.structuredContent?.result ?? {};
      ok((sr.matches ?? []).length === 4 && sr.truncated === true, "search-in-files honors maxMatches + truncated flag", JSON.stringify(sr).slice(0, 200));

      const hashed = await client.callTool({ name: "hash-file", arguments: { path: scratch.hash } });
      ok(hashed.structuredContent?.result === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        "hash-file known sha256 vector (\"abc\")", textOf(hashed));

      const globbed = await client.callTool({
        name: "find-files-by-pattern",
        arguments: { root: SAMPLE_DIR, pattern: `smoke-*-${process.pid}.txt` }
      });
      const gm = globbed.structuredContent?.result?.matches ?? [];
      ok(gm.length === 3 && gm.every((m) => m.startsWith("smoke-")), "find-files-by-pattern lists the scratch trio", JSON.stringify(gm));

      const gitStatus = await client.callTool({ name: "git-read-only", arguments: { cwd: REPO_ROOT, subcommand: "status", args: ["--porcelain"] } });
      ok(gitStatus.structuredContent?.result?.statusOk === true, "git-read-only status allowed in repo", textOf(gitStatus).slice(0, 150));
      const gitCommit = await client.callTool({ name: "git-read-only", arguments: { cwd: REPO_ROOT, subcommand: "commit", args: ["-m", "nope"] } });
      ok(gitCommit.isError === true, "git-read-only rejects write subcommands at the schema (z.enum) level", textOf(gitCommit).slice(0, 150));
    } finally {
      cleanScratch();
    }
  });

  // ---- --toolset all: full catalog + callback registry lifecycle -----------
  console.log("\n[toolset: all]");
  await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", "all"] }, async (client) => {
    const { tools } = await client.listTools();
    const names = new Set(tools.map((t) => t.name));
    console.log(`[tools/list] ${tools.length} tools registered (--toolset all)`);
    ok(tools.length === 149, "all: 149 async tools registered", `got ${tools.length}`);
    ok(names.has("register-callback") && names.has("clear-callback-registry"), "all: registry tools present");
    ok(names.has("to-capitalize") && names.has("mime-types"), "all: dropped-by-primary tools present");
    ok(names.has("spawn-on-child-process"), "all: demoted spawn-on-child-process still opt-in registrable");
    ok(names.has("fetch-url") && names.has("hash-string") && names.has("parse-csv") && names.has("base64-encode"), "all: new secondary tools present");
    ok(names.has("parse-cron") && names.has("dates-between") && names.has("start-of-week") && names.has("end-of-month"), "all: mission #7 secondary date tools present");
    ok(names.has("parse-version") && names.has("coerce-version") && names.has("increment-version"), "all: mission #8 secondary semver tools present");
    ok(!names.has("readdir-sync"), "all: isSync skips still apply");

    // annotations only visible on opt-in tools (fetch-url + callback registry)
    const annAll = (n) => tools.find((t) => t.name === n)?.annotations;
    ok(annAll("fetch-url")?.openWorldHint === true && annAll("fetch-url")?.readOnlyHint === true, "annotation: fetch-url openWorld + readOnly", JSON.stringify(annAll("fetch-url")));
    ok(annAll("register-callback")?.destructiveHint === true && annAll("register-callback")?.openWorldHint === true, "annotation: register-callback (arbitrary code) destructive + openWorld", JSON.stringify(annAll("register-callback")));
    ok(annAll("clear-callback-registry")?.destructiveHint === true && annAll("clear-callback-registry")?.openWorldHint === undefined, "annotation: clear-callback-registry destructive, not openWorld", JSON.stringify(annAll("clear-callback-registry")));
    ok(annAll("wait-for-condition")?.openWorldHint === true && annAll("wait-for-condition")?.destructiveHint === false, "annotation: wait-for-condition (runs code) openWorld, non-destructive", JSON.stringify(annAll("wait-for-condition")));

    const dto = await client.callTool({ name: "date-time-object", arguments: { date: "2026-05-05T12:00:00" } });
    const r = dto.structuredContent?.result ?? {};
    ok(
      r.day === "Tuesday" && r.month === "May" && r.year === 2026 && r.date === 5,
      "all: date-time-object structured content correct",
      JSON.stringify(r)
    );

    const b64 = await client.callTool({ name: "base64-decode", arguments: { str: "SGVsbG8=" } });
    ok(b64.structuredContent?.result === "Hello", "all: base64-decode known vector", textOf(b64));
    const b64bad = await client.callTool({ name: "base64-decode", arguments: { str: "a!b" } });
    ok(b64bad.isError === true, "all: invalid base64 rejected as isError");

    // new stats/data secondary tools — exercise the trickier output shapes
    const agg = await client.callTool({ name: "aggregate", arguments: { items: [{ g: "x", v: 1 }, { g: "x", v: 3 }, { g: "y", v: 5 }], by: "g", metrics: [{ name: "sum", field: "v", op: "sum" }] } });
    ok((agg.structuredContent?.result ?? []).find((r) => r.g === "x")?.sum === 4, "aggregate sum metric over MCP", textOf(agg));
    const part = await client.callTool({ name: "partition", arguments: { items: [{ ok: true }, { ok: false }], predicate: "ok" } });
    ok(Array.isArray(part.structuredContent?.result) && part.structuredContent.result[0].length === 1 && part.structuredContent.result[1].length === 1, "partition tuple output over MCP", textOf(part));
    const bkt = await client.callTool({ name: "bucket-time-series", arguments: { items: [{ t: 0 }, { t: 10 }], time: "t", bucketMs: 86400000 } });
    ok(bkt.structuredContent?.result?.buckets?.[0]?.count === 2, "bucket-time-series day bucket over MCP", textOf(bkt));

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

  // ---- boot fails closed without path grants (mission 2f) -------------------
  console.log("\n[fail-closed boot]");
  const noPaths = spawnSync(process.execPath, [SERVER_PATH], { encoding: "utf8", env: cleanSpawnEnv() });
  ok(noPaths.status === 1 && (noPaths.stderr || "").includes("Refusing to boot"),
    "no path grants → exit 1 with fail-closed message", `${noPaths.status} ${(noPaths.stderr || "").slice(0, 200)}`);

  const badHosts = spawnSync(process.execPath, [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--allowed-hosts", "not-json"], { encoding: "utf8", env: cleanSpawnEnv() });
  ok(badHosts.status === 1 && (badHosts.stderr || "").includes("Invalid JSON"), "--allowed-hosts invalid JSON exits 1", (badHosts.stderr || "").slice(0, 200));

  const nonArrayHosts = spawnSync(process.execPath, [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--allowed-hosts", '{"a":1}'], { encoding: "utf8", env: cleanSpawnEnv() });
  ok(nonArrayHosts.status === 1 && (nonArrayHosts.stderr || "").includes("JSON array of host strings"), "--allowed-hosts non-array exits 1", (nonArrayHosts.stderr || "").slice(0, 200));

  await withServer({ args: ["--allow-auto-paths"] }, async (client) => {
    const { tools } = await client.listTools();
    ok(tools.length === PRIMARY_TOOL_NAMES.length, "--allow-auto-paths boots with the default toolset", `got ${tools.length}`);
    const paths = await client.callTool({ name: "get-user-allowed-paths", arguments: {} });
    ok((paths.structuredContent?.result ?? []).length >= 1, "auto-detected safe paths active under --allow-auto-paths");
  });

  // ---- maxToolInputElements guard (mission 2b) ------------------------------
  console.log("\n[maxToolInputElements]");
  await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", "all"] }, async (client) => {
    let rejected = false;
    let errMsg = "";
    try {
      const big = await client.callTool({ name: "enumerate", arguments: { items: Array.from({ length: 1500 }, (_, i) => `item-${i}`) } });
      if (big.isError) { rejected = true; errMsg = textOf(big); }
    } catch (err) {
      rejected = true;
      errMsg = err?.message ?? String(err);
    }
    ok(rejected && /maximum|InvalidParams|-32602/i.test(errMsg), "oversized arguments rejected (>1000 elements)", errMsg.slice(0, 160) || "call succeeded — NOT rejected");
    const stillAlive = await client.callTool({ name: "enumerate", arguments: { items: ["a", "b"] } });
    ok(stillAlive.structuredContent?.result === "a or b", "server survives the rejection and keeps serving", textOf(stillAlive));
  });

  // ---- fetch-url host gating over the wire (mission 4g) ---------------------
  console.log("\n[fetch-url gating]");
  const gateServer = http.createServer((req, res) => {
    if (req.url === "/ok") { res.writeHead(200, { "content-type": "text/plain" }); res.end("gated-ok"); }
    else if (req.url === "/page") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<html><head><title>P</title><style>b{}</style></head><body><h1>Heading</h1><p>Body &amp; text</p><script>bad()</script></body></html>");
    }
    else if (req.url === "/escape") { res.writeHead(302, { location: "http://127.0.0.1:9/escaped" }); res.end(); }
    else { res.writeHead(404); res.end("nope"); }
  });
  await new Promise((r) => gateServer.listen(0, "127.0.0.1", r));
  const gatePort = gateServer.address().port;
  try {
    await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", "all", "--allowed-hosts", JSON.stringify(["127.0.0.1"])] }, async (client) => {
      const res = await client.callTool({ name: "fetch-url", arguments: { url: `http://127.0.0.1:${gatePort}/ok` } });
      ok(res.structuredContent?.result?.body === "gated-ok", "fetch-url allows an allowlisted loopback host", textOf(res).slice(0, 150));

      // extractText over the wire (mission #12): HTML body → extracted text
      const page = await client.callTool({ name: "fetch-url", arguments: { url: `http://127.0.0.1:${gatePort}/page`, extractText: true } });
      const pr = page.structuredContent?.result ?? {};
      ok(pr.extracted === true && pr.body === "P\n\nHeading\n\nBody & text",
        "fetch-url extractText:true returns extracted HTML text", JSON.stringify(pr).slice(0, 200));
    });

    await withServer({ args: ["--allowed-paths", allowedPathsJson, "--toolset", "all"] }, async (client) => {
      const res = await client.callTool({ name: "fetch-url", arguments: { url: `http://127.0.0.1:${gatePort}/ok` } });
      ok(res.isError === true && textOf(res).includes("Denied Access Error"), "fetch-url denies when no hosts are configured", textOf(res).slice(0, 150));
    });

    // redirect-escape: only "localhost" granted; server redirects to 127.0.0.1
    const hostsConfigPath = fileURLToPath(new URL(`./.tmp-config-hosts-${process.pid}.json`, import.meta.url));
    writeFileSync(hostsConfigPath, JSON.stringify({
      userAllowedPaths: [{ path: SAMPLE_DIR, permissions: "rwd" }],
      networkAllowedHosts: ["localhost"],
    }));
    try {
      await withServer({ args: ["--config", hostsConfigPath, "--toolset", "all"] }, async (client) => {
        const okHop = await client.callTool({ name: "fetch-url", arguments: { url: `http://localhost:${gatePort}/ok` } });
        ok(okHop.structuredContent?.result?.body === "gated-ok", "--config networkAllowedHosts channel works (localhost granted)", textOf(okHop).slice(0, 150));
        let deniedHop = null;
        try {
          deniedHop = await client.callTool({ name: "fetch-url", arguments: { url: `http://localhost:${gatePort}/escape` } });
        } catch (err) {
          deniedHop = { isError: true, content: [{ type: "text", text: String(err?.message ?? err) }] };
        }
        ok(deniedHop.isError === true, "redirect escaping the allowlist is rejected per hop", textOf(deniedHop ?? {}).slice(0, 200));
        ok((deniedHop && textOf(deniedHop)).includes("networkAllowedHosts"), "escape rejection names the allowlist", textOf(deniedHop ?? {}).slice(0, 200));
      });
    } finally {
      unlinkSync(hostsConfigPath);
    }
  } finally {
    gateServer.closeAllConnections();
    await new Promise((r) => gateServer.close(r));
  }

  // ---- transport: streamable-http + bearer auth (mission 2h) -----------------
  console.log("\n[transport: streamable-http + bearer]");
  // boot fails closed without a bearer token
  const httpNoToken = spawnSync(process.execPath,
    [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--transport", "streamable-http"],
    { encoding: "utf8", env: cleanSpawnEnv() });
  ok(httpNoToken.status === 1 && (httpNoToken.stderr || "").includes("bearer token"),
    "streamable-http without a bearer token exits 1", httpNoToken.stderr.slice(0, 200));

  // unknown transport value fails closed
  const bogusTransport = spawnSync(process.execPath,
    [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--transport", "carrier-pigeon"],
    { encoding: "utf8" });
  ok(bogusTransport.status === 1 && (bogusTransport.stderr || "").includes("Unknown transport"),
    "unknown --transport value exits 1", bogusTransport.stderr.slice(0, 200));

  // happy path: ephemeral loopback server, bearer enforced, real SDK client
  const HTTPTOK = `smoke-${process.pid}-tok`;
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath,
      [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--toolset", "primary",
        "--transport", "streamable-http", "--http-port", "0", "--bearer-token", HTTPTOK],
      { cwd: fileURLToPath(new URL("..", import.meta.url)), env: cleanSpawnEnv(), stdio: ["pipe", "ignore", "pipe"] });
    let port = null;
    let settled = false;
    const failFast = (msg) => { if (!settled) { settled = true; child.kill("SIGKILL"); reject(new Error(msg)); } };
    const timer = setTimeout(() => failFast("http server never bound"), 20000);
    child.stderr.on("data", (d) => {
      const m = /LISTENING (\S+) (\d+)/.exec(String(d));
      if (m && !port) {
        port = Number(m[2]);
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        void (async () => {
          try {
            const url = `http://127.0.0.1:${port}/`;
            const initBody = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "1" } } });
            const noAuth = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: initBody });
            ok(noAuth.status === 401, "HTTP request without a bearer token → 401", `got ${noAuth.status}`);
            const wrongAuth = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer nope" }, body: initBody });
            ok(wrongAuth.status === 401, "HTTP request with a wrong bearer token → 401", `got ${wrongAuth.status}`);

            const transport = new StreamableHTTPClientTransport(new URL(url), {
              requestInit: { headers: { authorization: `Bearer ${HTTPTOK}` } },
            });
            const client = new Client({ name: "smoke-http-client", version: "1.0.0" });
            await client.connect(transport);
            const { tools } = await client.listTools();
            ok(tools.length === PRIMARY_TOOL_NAMES.length, "HTTP client lists the curated primary set over the wire", `got ${tools.length}`);
            const stripRes = await client.callTool({ name: "strip-html", arguments: { html: "<p>x <b>y</b></p>" } });
            ok(stripRes.structuredContent?.result === "x y", "HTTP client calls strip-html over the wire", JSON.stringify(stripRes.structuredContent));
            await client.close();
          } catch (err) {
            ok(false, `HTTP happy-path client flow threw: ${err && err.message}`);
          } finally {
            child.kill("SIGINT");
            resolve();
          }
        })();
      }
    });
    child.on("exit", () => { clearTimeout(timer); if (!settled) failFast("http server exited before binding"); });
  });

  // ---- graceful shutdown (SIGINT; POSIX only — Windows can't deliver it) ----
  if (process.platform === "win32") {
    console.log("\n[graceful shutdown] SKIPPED on win32 (external SIGINT not deliverable); covered by CI ubuntu job");
  } else {
    console.log("\n[graceful shutdown]");
    await new Promise((resolve) => {
      const child = spawn(process.execPath, [SERVER_PATH, "--allowed-paths", allowedPathsJson], {
        cwd: fileURLToPath(new URL("..", import.meta.url)),
        env: cleanSpawnEnv(),
        stdio: ["pipe", "pipe", "pipe"],
      });
      let ready = false;
      const finish = (code) => {
        ok(code === 0, `SIGINT leads to clean exit 0 (got ${code})`);
        resolve();
      };
      child.stderr.on("data", (d) => {
        if (!ready && String(d).includes("ready (stdio)")) {
          ready = true;
          child.kill("SIGINT");
        }
      });
      child.on("exit", (code) => finish(code));
      setTimeout(() => { if (child.exitCode === null) child.kill("SIGKILL"); }, 15000).unref?.();
    });
  }

  // ---- toolset failure modes -------------------------------------------------
  console.log("\n[toolset failure modes]");
  const bogus = spawnSync(process.execPath, [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--toolset", "definitely-not-a-toolset"], { encoding: "utf8" });
  ok(bogus.status === 1 && (bogus.stderr || "").includes("Cannot load toolset"), "unknown toolset value exits with error", bogus.stderr);

  const badToolsetPath = fileURLToPath(new URL(`./.tmp-toolset-bad-${process.pid}.json`, import.meta.url));
  writeFileSync(badToolsetPath, JSON.stringify(["generate-uuid", "no-such-tool-xyz"]));
  try {
    const unknownName = spawnSync(process.execPath, [SERVER_PATH, "--allowed-paths", allowedPathsJson, "--toolset", badToolsetPath], { encoding: "utf8" });
    ok(unknownName.status === 1 && (unknownName.stderr || "").includes("Unknown urlName"), "unknown urlName in toolset file exits with error", unknownName.stderr);
  } finally {
    unlinkSync(badToolsetPath);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed === 0 ? 0 : 1;
}

const guard = setTimeout(() => {
  console.error("TIMEOUT after 180s");
  process.exit(1);
}, 180000);
guard.unref?.();

main().catch((err) => {
  console.error("Smoke run crashed:", err);
  process.exit(1);
});
