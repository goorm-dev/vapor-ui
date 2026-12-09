import { createVar } from '@vanilla-extract/css';
import { calc } from '@vanilla-extract/css-utils';

import { focusRingOutset, interaction } from '~/styles/mixins/interactions.css';
import { componentStyle } from '~/styles/mixins/layer-style.css';
import { when } from '~/styles/mixins/logical-states';
import { typography } from '~/styles/mixins/typography.css';
import { vars } from '~/styles/themes.css';

// NOTE: Root owns every size value so a future `size` variant only has to change these.
const height = createVar('side-navigation-height');
const paddingInline = createVar('side-navigation-padding-inline');
const gap = createVar('side-navigation-gap');
const iconSize = createVar('side-navigation-icon-size');

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const TRANSITION = '200ms cubic-bezier(.4,0,.2,1)';

export const root = componentStyle({
    vars: {
        [gap]: vars.size.space[100],
        [paddingInline]: vars.size.space[200],
        [height]: vars.size.dimension[500],
        [iconSize]: vars.size.dimension[250],
    },
});

export const list = componentStyle({
    display: 'flex',
    flexDirection: 'column',

    margin: 0,
    padding: 0,
    listStyle: 'none',
});

export const item = componentStyle({
    display: 'flex',
    alignItems: 'center',
});

const row = componentStyle([
    interaction({ scale: 'light' }),
    typography({ style: 'subtitle1' }),

    {
        display: 'flex',
        alignItems: 'center',
        gap,

        borderRadius: vars.size.borderRadius[300],
        backgroundColor: 'transparent',

        paddingInline,
        height,

        textDecoration: 'none',
        color: vars.color.foreground.normal,

        selectors: {
            [when.current()]: { backgroundColor: vars.color.background['hint-weak'] },
            [when.disabled()]: { opacity: 0.32, pointerEvents: 'none' },
        },
    },
]);

export const link = componentStyle([row, { flex: 1, minWidth: 0 }]);

export const subLink = componentStyle([
    row,
    {
        flex: 1,
        // NOTE: Lines the label up with the label of the trigger above it, past its icon.
        paddingInlineStart: calc.add(paddingInline, iconSize, gap),
        minWidth: 0,
        color: vars.color.foreground.secondary,

        selectors: {
            [when.current()]: { color: vars.color.foreground.normal },
        },
    },
]);

export const trigger = componentStyle([
    row,
    {
        border: 'none',
        cursor: 'pointer',
        width: '100%',
        textAlign: 'start',
    },
]);

export const label = componentStyle({
    display: 'block',
    flex: 1,
    minWidth: 0,

    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
});

export const indicator = componentStyle({
    display: 'flex',
    flexShrink: 0,

    transition: `transform ${TRANSITION}`,
    marginInlineStart: 'auto',

    color: vars.color.foreground.secondary,

    selectors: {
        '[data-panel-open] > &': { transform: 'rotate(180deg)' },
    },

    '@media': {
        [REDUCED_MOTION]: { transition: 'none' },
    },
});

// NOTE: Sizes only the default chevron. An icon passed as children keeps its own `size`.
export const indicatorIcon = componentStyle({ width: iconSize, height: iconSize });

export const panel = componentStyle({
    display: 'flex',
    flexDirection: 'column',

    transition: `height ${TRANSITION}`,
    willChange: 'height',
    // NOTE: The panel clips its overflow for the height transition. The padding widens the clip
    // box so the focus ring of a sub link stays whole, and the negative margin gives the room back.
    margin: calc.negate(focusRingOutset),

    padding: focusRingOutset,

    height: 'var(--collapsible-panel-height)',
    overflow: 'hidden',
    listStyle: 'none',

    selectors: {
        '&[data-starting-style], &[data-ending-style]': { height: 0 },
    },

    '@media': {
        [REDUCED_MOTION]: { transition: 'none' },
    },
});
