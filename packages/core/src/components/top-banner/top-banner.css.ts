import type { RecipeVariants } from '@vanilla-extract/recipes';

import { componentRecipe, componentStyle } from '~/styles/mixins/layer-style.css';
import { typography } from '~/styles/mixins/typography.css';
import { vars } from '~/styles/themes.css';

export const root = componentRecipe({
    base: [
        typography({ style: 'subtitle1' }),
        {
            paddingBlock: vars.size.space[150],
            paddingInline: vars.size.space[200],
        },
    ],

    defaultVariants: { colorPalette: 'primary' },
    variants: {
        /**
         * Color palette of the banner, applied to its background and text.
         */
        colorPalette: {
            primary: {
                backgroundColor: vars.color.background.primary,
                color: vars.color.foreground.staticWhite,
            },
            danger: {
                backgroundColor: vars.color.background.danger,
                color: vars.color.foreground.staticWhite,
            },
            contrast: {
                backgroundColor: vars.color.background.contrast,
                color: vars.color.foreground.inverse,
                vars: {
                    [vars.color.interaction.border.focus]:
                        vars.color.interaction.border.focusInverse,
                },
            },
        },
    },
});

export const icon = componentStyle({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: vars.typography.lineHeight['075'],
});

export const close = componentStyle({
    // Lets the md button take a 24px slot, as in Figma, so it does not make the banner taller.
    margin: `calc(-1 * ${vars.size.space['050']})`,
    selectors: {
        // Beats the ghost Button color (same layer, one class) so the icon follows the banner text color.
        [`${root.classNames.base} &`]: { color: 'inherit' },
    },
});

export type TopBannerVariants = NonNullable<RecipeVariants<typeof root>>;
