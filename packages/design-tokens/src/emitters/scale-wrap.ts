/**
 * Runtime scale factors Vapor applies to size + non-weight typography
 * tokens. Keeping them in the emitted CSS lets external consumers
 * (Tailwind preset, raw CSS integrations) inherit the same runtime knob
 * core uses without pulling anything from @vapor-ui/core.
 *
 * Fallback = `1` so a consumer that never sets the scale-factor var
 * still renders the token at its raw dimension.
 */

const SCALE_FACTOR_VAR = 'var(--vapor-scale-factor, 1)';
const RADIUS_FACTOR_VAR = 'var(--vapor-radius-factor, 1)';

function hasPrefix(path: string[], prefix: string[]): boolean {
    if (path.length < prefix.length) return false;
    for (let i = 0; i < prefix.length; i += 1) {
        if (path[i] !== prefix[i]) return false;
    }
    return true;
}

/**
 * Wrap an already-encoded leaf value in the right calc() if its token
 * category scales at runtime. Returns the input unchanged otherwise.
 * `path` segments are the emitted var-name parts (e.g.
 * `["size", "space", "300"]`).
 */
export function wrapScalable(path: string[], encoded: string): string {
    if (hasPrefix(path, ['size', 'borderRadius'])) {
        return `calc(${RADIUS_FACTOR_VAR} * ${encoded})`;
    }
    if (hasPrefix(path, ['size', 'space']) || hasPrefix(path, ['size', 'dimension'])) {
        return `calc(${SCALE_FACTOR_VAR} * ${encoded})`;
    }
    if (
        hasPrefix(path, ['typography', 'fontSize']) ||
        hasPrefix(path, ['typography', 'lineHeight']) ||
        hasPrefix(path, ['typography', 'letterSpacing'])
    ) {
        return `calc(${SCALE_FACTOR_VAR} * ${encoded})`;
    }
    return encoded;
}
