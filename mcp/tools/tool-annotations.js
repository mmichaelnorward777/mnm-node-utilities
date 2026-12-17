/**
 * MCP tool annotations (mission #6a, 2026-12-17).
 *
 * Emits the standard MCP `ToolAnnotations` so clients can auto-allow read-only
 * tools and prompt only on mutating/destructive ones. The security posture was
 * already implicit across the hardening work; this file makes it machine-readable
 * in ONE auditable place (the same curated-list pattern as primary-reduced.js).
 *
 * Rules (documented, applied uniformly):
 *   readOnlyHint    true  ⇔ the tool performs NO environment mutation and does
 *                         NOT execute caller-supplied code.
 *   destructiveHint true  ⇔ the tool can delete/overwrite data OR execute code
 *                         (only meaningful when readOnlyHint is false).
 *   idempotentHint  included only when readOnlyHint is false; we deliberately
 *                         under-claim as false for every mutator/runner so no
 *                         client auto-retries a mutation.
 *   openWorldHint   true  ⇔ the tool reaches the network or runs arbitrary code.
 *                         OMITTED when false (the MCP default) to keep the
 *                         tools/list payload lean (this server counts tokens).
 *
 * Default = pure / read-only compute (date, string, URL, object, JSON, hash,
 * semver, stats, data-shaping, all fs READS) → `{ readOnlyHint: true }`, which
 * is correct for every new pure module shipped later (#8–#11) with no table edit.
 *
 * FOOTGUN: a NEW mutating fs tool must be added to DESTRUCTIVE_FS, or it falls
 * through to readOnlyHint:true. The smoke test guards the load-bearing names.
 *
 * A descriptor may override by setting `metadata.annotations`; server.js prefers
 * that over this table, so future modules can annotate inline if they prefer.
 */

// fs mutations through the permission gate (local sandbox → NOT open world).
const DESTRUCTIVE_FS = new Set([
  "write-file", "write-file-sync",
  "append-file", "append-file-sync",
  "mkdir", "mkdir-sync",
  "create-dir-path",
  "delete-file", "delete-file-sync",
  "delete-dir", "delete-dir-sync",
  "delete-all-files-in-dir-path",
  "delete-all-dirs-in-dir-path",
  "delete-all-in-dir-path",
  "delete-all-empty-files-in-directory",
  "delete-all-empty-dirs-in-directory",
]);

// Local execution primitives: destructive AND open world (they reach the OS).
const EXEC = new Set(["run-system-command", "spawn-on-child-process"]);

// Registry primitives that mutate it. register-callback is the arbitrary-code
// entry point; debounce rebinds an entry; remove/clear drop entries.
const DESTRUCTIVE_REGISTRY = new Set([
  "register-callback", "remove-callback", "clear-callback-registry", "debounce",
]);

// Primitives that RUN caller-registered code but do not themselves mutate env.
const CODE_RUNNERS = new Set(["moderator", "wait-for-condition"]);

// Anything that touches the network or executes caller-supplied code.
const OPEN_WORLD = new Set([
  "fetch-url",
  ...EXEC,
  "register-callback",
  "debounce",
  ...CODE_RUNNERS,
]);

/**
 * @param {string} urlName the descriptor's urlName
 * @returns {object} a lean MCP ToolAnnotations object (openWorldHint omitted when false)
 */
export function annotationsFor(urlName) {
  // Plain fs mutators: local, not open world.
  if (DESTRUCTIVE_FS.has(urlName)) {
    return { readOnlyHint: false, destructiveHint: true, idempotentHint: false };
  }
  // Code-exec / registry mutators.
  if (EXEC.has(urlName) || DESTRUCTIVE_REGISTRY.has(urlName)) {
    const a = { readOnlyHint: false, destructiveHint: true, idempotentHint: false };
    if (OPEN_WORLD.has(urlName)) a.openWorldHint = true;
    return a;
  }
  // Run caller code but mutate nothing themselves → open world, non-destructive.
  if (CODE_RUNNERS.has(urlName)) {
    return { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
  }
  // Default: read-only compute (fetch-url = read-only network).
  const a = { readOnlyHint: true };
  if (OPEN_WORLD.has(urlName)) a.openWorldHint = true;
  return a;
}

export default annotationsFor;
