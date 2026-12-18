# JWT Utils (`jwt-utils.js`)

**DECODE-ONLY** JWT inspection — zero dependencies, never throws. There is
deliberately **no signature verification and no secret handling**: a decoded
payload is untrusted attacker-controlled data, and every success result
carries `unverified:true` to keep consumers honest. `getUtilities()` exposes
`decodeJwt`; the MCP server registers it under group `jwt-utillities`
(secondary — a decoder is a viewer, not a gate).

## API

### 1. `decodeJwt(token)`
Split on `.`, require exactly three parts with non-empty header + payload
(an empty signature is fine — the `alg:"none"` convention), base64url +
`JSON.parse` both segments, require both to be JSON **objects**.

Success:
```js
{
  statusOk: true,
  unverified: true,          // ALWAYS — nothing is verified
  header, payload,           // parsed JSON objects (untrusted data)
  signature,                 // raw base64url segment
  claimsFormatted: {         // iat/exp/nbf → UTC ISO strings when numeric
    iat: "2018-01-18T01:30:22.000Z",
    exp: "…"
  },
  expired                    // only when exp is numeric: now > exp (boolean)
}
```

Failure (`statusOk:false`, `message`, never a throw): wrong part count,
empty header/payload, non-base64url segment, impossible base64url length,
segment that is not JSON, header/payload that decode to a string/array.
