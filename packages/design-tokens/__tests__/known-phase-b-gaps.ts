/**
 * Names present in `@vapor-ui/core` but not yet in the raws DTCG files.
 * These gaps are closed by the Phase B raws regeneration
 * (`generate-raws.ts` from `@vapor-ui/color-generator`), after which
 * entries deleted here force the parity test to prove the names ship.
 */

const SEMANTIC_LIGHT_GAPS = [
    // background keys core has (bare + -weak + canvas role tokens)
    '--vapor-color-background-primary-weak',
    '--vapor-color-background-primary',
    '--vapor-color-background-secondary-weak',
    '--vapor-color-background-secondary',
    '--vapor-color-background-success-weak',
    '--vapor-color-background-success',
    '--vapor-color-background-warning-weak',
    '--vapor-color-background-warning',
    '--vapor-color-background-danger-weak',
    '--vapor-color-background-danger',
    '--vapor-color-background-hint-weak',
    '--vapor-color-background-hint',
    '--vapor-color-background-contrast-weak',
    '--vapor-color-background-contrast',
    '--vapor-color-background-canvas-base',
    '--vapor-color-background-canvas-sunken',
    '--vapor-color-background-canvas-raised',
    '--vapor-color-background-canvas-dim',
    '--vapor-color-background-canvas-overlay',
    '--vapor-color-background-canvas-inverse',

    // foreground keys core has (bare + -strong + static variants)
    '--vapor-color-foreground-primary',
    '--vapor-color-foreground-primary-strong',
    '--vapor-color-foreground-secondary',
    '--vapor-color-foreground-success',
    '--vapor-color-foreground-success-strong',
    '--vapor-color-foreground-warning',
    '--vapor-color-foreground-warning-strong',
    '--vapor-color-foreground-danger',
    '--vapor-color-foreground-danger-strong',
    '--vapor-color-foreground-hint',
    '--vapor-color-foreground-contrast',
    '--vapor-color-foreground-normal',
    '--vapor-color-foreground-staticWhite',
    '--vapor-color-foreground-staticBlack',
];

const PRIMITIVE_GAPS = [
    // gray has a 025 shade in core; raws only covers 050..900
    '--vapor-color-gray-025',
];

export const KNOWN_PHASE_B_GAPS_LIGHT = [...PRIMITIVE_GAPS, ...SEMANTIC_LIGHT_GAPS];
export const KNOWN_PHASE_B_GAPS_DARK = [...PRIMITIVE_GAPS, ...SEMANTIC_LIGHT_GAPS];
