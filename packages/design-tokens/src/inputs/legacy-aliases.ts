/**
 * Semantic color names (`--vapor-color-background-primary-100` …) that Figma no
 * longer defines. Key: old name after `--vapor-color-`. Value: the Figma
 * semantic name it renames, emitting that name's value in each theme, or a
 * primitive name, emitting `var(--vapor-color-<primitive>)`.
 * The model skips an alias whose old name the raws still define.
 *
 * Remove in the next major.
 */
export const LEGACY_ALIASES: Record<string, string> = {
    'background-primary-100': 'background-primary-weak',
    'background-primary-200': 'background-primary',
    'background-contrast-100': 'background-contrast-weak',
    'background-contrast-200': 'background-contrast',
    'background-canvas-100': 'background-canvas-base',
    'background-canvas-200': 'background-secondary-weak',
    'background-overlay-100': 'background-canvas-overlay',
    'background-secondary-100': 'background-secondary-weak',
    'background-secondary-200': 'background-secondary',
    'background-success-100': 'background-success-weak',
    'background-success-200': 'background-success',
    'background-warning-100': 'background-warning-weak',
    'background-warning-200': 'background-warning',
    'background-danger-100': 'background-danger-weak',
    'background-danger-200': 'background-danger',
    'background-hint-100': 'background-hint-weak',
    'background-hint-200': 'background-hint',
    'background-canvas-dim': 'background-canvas-backdrop',
    'foreground-primary-100': 'foreground-primary',
    'foreground-primary-200': 'foreground-primary-strong',
    'foreground-danger-100': 'foreground-danger',
    'foreground-danger-200': 'foreground-danger-strong',
    'foreground-hint-100': 'foreground-hint',
    'foreground-hint-200': 'foreground-secondary',
    'foreground-normal-100': 'foreground-secondary',
    'foreground-normal-200': 'foreground-normal',
    'foreground-secondary-100': 'foreground-secondary',
    'foreground-secondary-200': 'foreground-normal',
    'foreground-success-100': 'foreground-success',
    'foreground-success-200': 'foreground-success-strong',
    'foreground-warning-100': 'foreground-warning',
    'foreground-warning-200': 'foreground-warning-strong',
    'foreground-contrast-100': 'foreground-contrast',
    // Figma's link tokens declare this name with the same values as foreground-hint.
    'foreground-contrast-200': 'foreground-hint',
    // Not in Figma (designer: no product usage). Kept to avoid a breaking change;
    // remove together with the core references in a separate PR.
    'foreground-staticBlack': 'black',
};
