import type { RecipeVariants } from '@vanilla-extract/recipes';

import { componentRecipe, componentStyle } from '~/styles/mixins/layer-style.css';
import { typography } from '~/styles/mixins/typography.css';
import { vars } from '~/styles/themes.css';

const paddingInline = vars.size.space[200];
const closeSize = vars.size.dimension[300];

export const root = componentRecipe({
    base: [
        typography({ style: 'subtitle1' }),
        {
            position: 'relative',
            display: 'grid',
            gridAutoFlow: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: vars.size.space[100],
            paddingBlock: vars.size.space[150],
            paddingInline: `calc(${paddingInline} + ${closeSize} + ${vars.size.space[100]})`,
            // Both sides reserve the Close button's width so the content stays centered and never runs under it.
            width: '100%',
            minHeight: vars.size.dimension[700],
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
                vars: {
                    [vars.color.interaction.border.focus]:
                        vars.color.interaction.border.focusInverse,
                },
                backgroundColor: vars.color.background.contrast,
                color: vars.color.foreground.inverse,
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

export const label = componentStyle({
    minWidth: 0,
    overflowWrap: 'anywhere',
});

export const close = componentStyle({
    position: 'absolute',
    top: '50%',
    insetInlineEnd: paddingInline,
    transform: 'translateY(-50%)',
    selectors: {
        // Beats the ghost Button color (same layer, one class) so the icon follows the banner text color.
        [`${root.classNames.base} &`]: { color: 'inherit' },
    },
});

export type TopBannerVariants = NonNullable<RecipeVariants<typeof root>>;
