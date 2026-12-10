import { createVar } from '@vanilla-extract/css';
import type { RecipeVariants } from '@vanilla-extract/recipes';

import { interaction } from '~/styles/mixins/interactions.css';
import { componentRecipe, componentStyle } from '~/styles/mixins/layer-style.css';
import { when } from '~/styles/mixins/logical-states';
import { vars } from '~/styles/themes.css';

const boxShadowColor = createVar('box-shadow-color');

export const root = componentRecipe({
    base: [
        interaction(),
        {
            position: 'relative',

            display: 'flex',
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: vars.size.space[100],

            transitionDuration: '0.2s',

            transitionProperty: 'background-color, box-shadow',

            boxShadow: `inset 0 0 0 0.0625rem ${boxShadowColor}`,
            backgroundColor: vars.color.background['canvas-base'],

            padding: vars.size.space['000'],
            overflow: 'hidden',

            selectors: {
                [`${when.checked()}, ${when.indeterminate()}`]: {
                    boxShadow: 'none',
                    backgroundColor: vars.color.background['primary'],
                },

                [when.invalid()]: { vars: { [boxShadowColor]: vars.color.border.danger } },
                [`${when.invalid('&[data-invalid][data-checked]')}, ${when.invalid('&[data-invalid][data-indeterminate]')}`]:
                    { boxShadow: 'none', backgroundColor: vars.color.background['danger'] },

                [when.readonly()]: { backgroundColor: vars.color.gray['200'] },
                [`${when.readonly()}:active::before`]: { opacity: 0.08 },

                [`${when.disabled()}::before`]: { opacity: 0 },
                [when.disabled()]: { opacity: 0.32, pointerEvents: 'none' },
            },

            vars: { [boxShadowColor]: vars.color.border.normal },
        },
    ],

    defaultVariants: { invalid: false, size: 'md' },

    variants: {
        /**
         * Marks the checkbox as invalid, applying error styles. Sets `aria-invalid` on the `<span>` element.
         */
        invalid: { true: {}, false: {} },

        /**
         * Size of the checkbox, controlling its width, height, and corner radius, and the size of its check mark.
         */
        size: {
            md: {
                borderRadius: vars.size.borderRadius[100],
                width: vars.size.dimension[200],
                height: vars.size.dimension[200],
            },
            lg: {
                borderRadius: vars.size.borderRadius[200],
                width: vars.size.dimension[300],
                height: vars.size.dimension[300],
            },
        },
    },
});

export const indicator = componentRecipe({
    base: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: vars.color.foreground.staticWhite,
        selectors: {
            [when.readonly()]: {
                color: vars.color.foreground['hint'],
            },
        },
    },

    defaultVariants: { size: 'md' },
    variants: {
        size: {
            md: {
                width: vars.size.dimension[100],
                height: vars.size.dimension[100],
            },
            lg: {
                width: vars.size.dimension[150],
                height: vars.size.dimension[150],
            },
        },
    },
});

export const icon = componentStyle({
    transition: 'all 0.2s',
    fill: 'none',
    stroke: vars.color.foreground.staticWhite,
    strokeWidth: '4px',
    strokeDasharray: '22',
    strokeDashoffset: '66px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',

    selectors: {
        [`${indicator.classNames.base}[data-checked] > &`]: {
            strokeDashoffset: '44px',
        },

        [`${indicator.classNames.base}${when.readonly('[data-readonly]')} > &`]: {
            stroke: vars.color.foreground['hint'],
        },
    },
});

export type RootVariants = NonNullable<RecipeVariants<typeof root>>;
