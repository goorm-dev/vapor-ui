import type { ThemeOptions } from '@vapor-ui/color-generator';

/**
 * Input to `@vapor-ui/color-generator`'s `generatePrimitiveColorPalette`
 * that produces today's raws primitives on regen.
 *
 * Empty options means the generator uses its baked-in defaults:
 * - `BASE_COLOR_HEX` for the 11 basic colors
 * - `HUE_ANCHORS` for the hue curves
 * - no custom brand color, no hue overrides
 *
 * Phase B2 (user-approved regen) will lift Figma brand input in here. Until
 * then this stays empty so the dry-run parity test is a pure keyset check.
 */
export const THEME_INPUT: ThemeOptions = {};
