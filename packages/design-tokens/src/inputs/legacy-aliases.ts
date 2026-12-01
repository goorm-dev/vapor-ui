/**
 * Numbered semantic color names (`--vapor-color-background-primary-100` …) that
 * Figma no longer defines. Each key is the old name after `--vapor-color-`.
 *
 * - string: the new semantic name it renames; it emits the same value as that
 *   name in each theme.
 * - `{ light, dark }`: a primitive path per theme (`blue.100` →
 *   `var(--vapor-color-blue-100)`), used when no semantic name in the same
 *   role resolves to the same primitives in both themes.
 *
 * Remove in the next major.
 */
export type LegacyAlias = string | { light: string; dark: string };

export const LEGACY_ALIASES: Record<string, LegacyAlias> = {
    'background-primary-100': { light: 'blue.100', dark: 'blue.050' },
    'background-primary-200': 'background-primary',
    'background-contrast-100': { light: 'gray.300', dark: 'gray.800' },
    'background-contrast-200': { light: 'gray.800', dark: 'gray.300' },
    'background-canvas-100': { light: 'canvas', dark: 'gray.050' },
    'background-canvas-200': 'background-secondary-weak',
    'background-overlay-100': { light: 'canvas', dark: 'gray.100' },
    'background-secondary-100': { light: 'gray.050', dark: 'gray.050' },
    'background-secondary-200': 'background-secondary',
    'background-success-100': { light: 'green.100', dark: 'green.050' },
    'background-success-200': 'background-success',
    'background-warning-100': { light: 'orange.100', dark: 'orange.050' },
    'background-warning-200': 'background-warning',
    'background-danger-100': { light: 'red.100', dark: 'red.050' },
    'background-danger-200': 'background-danger',
    'background-hint-100': 'background-hint-weak',
    'background-hint-200': 'background-hint',
    'foreground-primary-100': 'foreground-primary',
    'foreground-primary-200': 'foreground-primary-strong',
    'foreground-danger-100': 'foreground-danger',
    'foreground-danger-200': 'foreground-danger-strong',
    'foreground-hint-100': { light: 'gray.600', dark: 'gray.600' },
    'foreground-hint-200': 'foreground-secondary',
    'foreground-normal-100': 'foreground-secondary',
    'foreground-normal-200': 'foreground-normal',
    'foreground-secondary-100': { light: 'gray.800', dark: 'gray.700' },
    'foreground-secondary-200': 'foreground-normal',
    'foreground-success-100': 'foreground-success',
    'foreground-success-200': 'foreground-success-strong',
    'foreground-warning-100': 'foreground-warning',
    'foreground-warning-200': 'foreground-warning-strong',
    'foreground-contrast-100': { light: 'gray.800', dark: 'gray.200' },
    'foreground-contrast-200': { light: 'gray.900', dark: 'gray.300' },
};
