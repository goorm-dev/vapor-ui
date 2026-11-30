import type { KeyColor, ThemeOptions } from '@vapor-ui/color-generator';

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export interface ColorThemeConfig {
    primary: KeyColor;
    /**
     * 추가 색상, 또는 같은 이름의 기본 색상 대체. `generatePrimitiveColorPalette`의 `basicColors`로 전달됩니다.
     */
    basicColors?: ThemeOptions['basicColors'];
}

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export interface CompleteCSSConfig {
    colors: ColorThemeConfig;
    scaling: number;
    radius: RadiusKey;
}

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export interface CSSGeneratorOptions {
    prefix?: string;
    format?: 'compact' | 'readable';
}

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export type RadiusKey = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export type ThemeVariant = 'light' | 'dark';
