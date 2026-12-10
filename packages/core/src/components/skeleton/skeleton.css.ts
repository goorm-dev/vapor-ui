import { createGlobalVar, globalStyle, keyframes } from '@vanilla-extract/css';
import type { RecipeVariants } from '@vanilla-extract/recipes';

import { layers } from '~/styles/layers.css';
import { componentRecipe } from '~/styles/mixins/layer-style.css';
import { vars } from '~/styles/themes.css';

const tokens = {
    background: createGlobalVar('vapor-color-skeleton-background'),
    gradientFrom: createGlobalVar('vapor-color-skeleton-background-gradientFrom'),
    gradientTo: createGlobalVar('vapor-color-skeleton-background-gradientTo'),
};

globalStyle(`:root, [data-vapor-theme='light']`, {
    '@layer': {
        [layers.theme]: {
            vars: {
                [tokens.background]: vars.color.gray['100'],
                [tokens.gradientFrom]: vars.color.gray['100'],
                [tokens.gradientTo]: vars.color.gray['025'],
            },
        },
    },
});

globalStyle(`[data-vapor-theme='dark']`, {
    '@layer': {
        [layers.theme]: {
            vars: {
                [tokens.background]: vars.color.gray['200'],
                [tokens.gradientFrom]: vars.color.gray['200'],
                [tokens.gradientTo]: vars.color.gray['500'],
            },
        },
    },
});

// Variant rules are emitted after `base`, so a reduced-motion override in `base` would lose.
// Each animation variant carries its own override instead.
const reducedMotion = (style: Record<string, string>) => ({
    '@media': { '(prefers-reduced-motion: reduce)': style },
});

const shimmerKeyframes = keyframes({
    to: { backgroundPosition: 'right -6.25rem top 0' },
});

const pulseKeyframes = keyframes({
    '0%, 100%': { opacity: 1 },
    '50%': { opacity: 0.5 },
});

/**
 * Style variants for the Skeleton component.
 */
export const root = componentRecipe({
    base: {
        display: 'block',
        backgroundColor: tokens.background,
        width: '100%',
        overflow: 'hidden',

        // Forced colors repaints backgroundColor to Canvas, which hides the skeleton. Pin it to CanvasText.
        '@media': {
            '(forced-colors: active)': {
                backgroundColor: 'CanvasText',
                forcedColorAdjust: 'none',
            },
        },
    },

    defaultVariants: { shape: 'square', size: 'md', animation: 'shimmer' },
    variants: {
        /**
         * Corner style of the skeleton.
         */
        shape: {
            rounded: {
                borderRadius: vars.size.borderRadius.circle,
            },
            square: {
                borderRadius: vars.size.borderRadius['300'],
            },
        },

        /**
         * Size of the skeleton, controlling height.
         */
        size: {
            sm: { height: vars.size.dimension['200'] },
            md: { height: vars.size.dimension['300'] },
            lg: { height: vars.size.dimension['400'] },
            xl: { height: vars.size.dimension['500'] },
        },

        /**
         * Animation that shows the skeleton is loading.
         */
        animation: {
            shimmer: {
                backgroundImage: `linear-gradient(90deg, ${tokens.gradientFrom}, ${tokens.gradientTo}, ${tokens.gradientFrom})`,
                backgroundPosition: 'left -6.25rem top 0',
                backgroundRepeat: 'no-repeat',
                backgroundSize: '6.25rem 100%',
                animation: `${shimmerKeyframes} 2s ease-in-out infinite`,
                ...reducedMotion({ animation: 'none', backgroundImage: 'none' }),
            },
            pulse: {
                animation: `${pulseKeyframes} 1.2s ease-in-out infinite`,
                ...reducedMotion({ animation: 'none' }),
            },
            none: {
                animation: 'none',
            },
        },
    },
});

export type SkeletonVariants = NonNullable<RecipeVariants<typeof root>>;
