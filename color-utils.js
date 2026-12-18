/**
 * color-utils.js — zero-dep color conversion + WCAG contrast (mission #11,
 * 2026-12-18). Parses hex (#RGB/#RGBA/#RRGGBB/#RRGGBBAA), rgb()/rgba()
 * (comma or space syntax, numbers or percentages), hsl()/hsla().
 * Never throws — `{ statusOk, … }` envelopes (same contract as semver/number).
 */
export default function getColorUtils() {

    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const round2 = (v) => Math.round(v * 100) / 100;

    // "50%" → 50; "255" → 255; accepts decimals and negative (rejected later).
    function num(token) {
        const m = /^([-+]?[0-9]*\.?[0-9]+)(%?)$/.exec(token.trim());
        if (!m) return null;
        return { value: parseFloat(m[1]), percent: m[2] === "%" };
    }

    function parseAlpha(token) {
        const n = num(token);
        if (!n) return null;
        const a = n.percent ? n.value / 100 : n.value;
        return a >= 0 && a <= 1 ? a : null;
    }

    /**
     * Any supported CSS color string → { r,g,b (0-255), a (0-1) } or null.
     */
    function parseColor(input) {
        const s = String(input ?? "").trim().toLowerCase();
        if (!s) return null;

        // hex
        if (/^#?[0-9a-f]+$/.test(s)) {
            const hex = s.startsWith("#") ? s.slice(1) : s;
            if ([3, 4, 6, 8].includes(hex.length)) {
                const v = (i) => parseInt(hex[i], 16);
                if (hex.length === 3) return { r: v(0) * 17, g: v(1) * 17, b: v(2) * 17, a: 1 };
                if (hex.length === 4) return { r: v(0) * 17, g: v(1) * 17, b: v(2) * 17, a: v(3) / 15 };
                if (hex.length === 6) return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a: 1 };
                return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a: parseInt(hex.slice(6, 8), 16) / 255 };
            }
            return null;
        }

        // functional: rgb()/hsl() with optional a
        const fn = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(s);
        if (!fn) return null;
        const kind = fn[1].startsWith("rgb") ? "rgb" : "hsl";
        const body = fn[2].trim();
        if (!body) return null;

        let tokens;
        let alphaToken = null;
        if (body.includes(",")) {
            // Legacy form: exactly 3 components, or 4 with alpha LAST.
            tokens = body.split(",").map((t) => t.trim());
            if (tokens.length === 4) {
                alphaToken = tokens.pop();
            } else if (tokens.length !== 3) {
                return null;
            }
        } else {
            const slash = body.split("/");
            tokens = slash[0].trim().split(/\s+/);
            if (slash.length > 1) alphaToken = slash[1].trim();
        }
        if (tokens.length !== 3) return null;

        if (kind === "rgb") {
            const parts = tokens.map(num);
            if (parts.some((p) => p === null)) return null;
            const comps = parts.map((p) => (p.percent ? clamp((p.value / 100) * 255, 0, 255) : clamp(p.value, 0, 255)));
            let a = 1;
            if (alphaToken !== null) {
                a = parseAlpha(alphaToken);
                if (a === null) return null;
            }
            return { r: comps[0], g: comps[1], b: comps[2], a };
        }

        // hsl: h deg (optional "deg"), s/l percentages (or bare numbers 0-100)
        let hRaw = tokens[0].trim();
        if (hRaw.endsWith("deg")) hRaw = hRaw.slice(0, -3);
        const h = num(hRaw);
        const sPart = num(tokens[1]);
        const lPart = num(tokens[2]);
        if (!h || !sPart || !lPart) return null;
        const sv = sPart.percent ? sPart.value : sPart.value;
        const lv = lPart.percent ? lPart.value : lPart.value;
        if (!(sv >= 0 && sv <= 100) || !(lv >= 0 && lv <= 100)) return null;
        let a = 1;
        if (alphaToken !== null) {
            a = parseAlpha(alphaToken);
            if (a === null) return null;
        }
        return { ...hslToRgb(h.value, sv, lv), a };
    }

    function hslToRgb(h, s, l) { // h degrees, s/l 0-100 → r/g/b 0-255 (rounded)
        const hh = ((h % 360) + 360) % 360;
        const ss = clamp(s, 0, 100) / 100;
        const ll = clamp(l, 0, 100) / 100;
        const c = (1 - Math.abs(2 * ll - 1)) * ss;
        const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
        const m = ll - c / 2;
        let r1, g1, b1;
        if (hh < 60) [r1, g1, b1] = [c, x, 0];
        else if (hh < 120) [r1, g1, b1] = [x, c, 0];
        else if (hh < 180) [r1, g1, b1] = [0, c, x];
        else if (hh < 240) [r1, g1, b1] = [0, x, c];
        else if (hh < 300) [r1, g1, b1] = [x, 0, c];
        else [r1, g1, b1] = [c, 0, x];
        return {
            r: Math.round((r1 + m) * 255),
            g: Math.round((g1 + m) * 255),
            b: Math.round((b1 + m) * 255)
        };
    }

    function rgbToHsl(r, g, b) { // → { h: 0-360, s: 0-100, l: 0-100 }
        const rn = r / 255, gn = g / 255, bn = b / 255;
        const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
        const l = (max + min) / 2;
        const d = max - min;
        if (d === 0) return { h: 0, s: 0, l: round2(l * 100) };
        const s = d / (1 - Math.abs(2 * l - 1));
        let h;
        if (max === rn) h = ((gn - bn) / d) % 6;
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
        return { h: round2(h), s: round2(s * 100), l: round2(l * 100) };
    }

    const hex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");

    /**
     * Parse any supported color string and return ALL representations:
     * rgb{r,g,b,a}, hsl{h,s,l,a}, hex (alpha appended only when a < 1),
     * css { hex, rgb, hsl } canonical strings. Never throws.
     */
    function colorConvert(color) {
        const parsed = parseColor(color);
        if (!parsed) {
            return { statusOk: false, message: `Unrecognized color: "${String(color ?? "")}" (accepts hex, rgb()/rgba(), hsl()/hsla())` };
        }
        const r = Math.round(parsed.r), g = Math.round(parsed.g), b = Math.round(parsed.b);
        const a = round2(parsed.a);
        const hsl = rgbToHsl(r, g, b);
        // hex8 re-renders from the RAW alpha (round2 would shift the last byte).
        const hex = parsed.a < 1 ? `#${hex2(r)}${hex2(g)}${hex2(b)}${hex2(parsed.a * 255)}` : `#${hex2(r)}${hex2(g)}${hex2(b)}`;
        const rgbCss = a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
        const hslCss = a < 1 ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
        return {
            statusOk: true,
            rgb: { r, g, b, a },
            hsl,
            hex,
            css: { hex, rgb: rgbCss, hsl: hslCss }
        };
    }

    // WCAG 2.x relative luminance (sRGB channels 0-255).
    function luminance(r, g, b) {
        const lin = (v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    }

    /**
     * WCAG contrast ratio between two colors (any parseable strings):
     * (L1 + 0.05) / (L2 + 0.05) ≥ 1. Returns ratio (2 dp), both luminances
     * (4 dp) and the four standard pass flags (AA 4.5/3.0, AAA 7.0/4.5).
     * Never throws; unparsable color → statusOk:false.
     */
    function contrastRatio(foreground, background) {
        const fg = parseColor(foreground);
        const bg = parseColor(background);
        if (!fg || !bg) {
            return { statusOk: false, message: `Unrecognized color: "${!fg ? String(foreground ?? "") : String(background ?? "")}"` };
        }
        const lFg = luminance(Math.round(fg.r), Math.round(fg.g), Math.round(fg.b));
        const lBg = luminance(Math.round(bg.r), Math.round(bg.g), Math.round(bg.b));
        const ratio = (Math.max(lFg, lBg) + 0.05) / (Math.min(lFg, lBg) + 0.05);
        return {
            statusOk: true,
            ratio: round2(ratio),
            luminance: { foreground: Math.round(lFg * 10000) / 10000, background: Math.round(lBg * 10000) / 10000 },
            wcag: {
                AA_normal: ratio >= 4.5,
                AA_large: ratio >= 3,
                AAA_normal: ratio >= 7,
                AAA_large: ratio >= 4.5
            }
        };
    }

    return {
        colorConvert,
        contrastRatio
    };
}
