import { calc } from '@vanilla-extract/css-utils';

import { foregrounds } from '~/styles/mixins/foreground.css';
import { componentStyle } from '~/styles/mixins/layer-style.css';
import { typography } from '~/styles/mixins/typography.css';
import { vars } from '~/styles/themes.css';

export const overlay = componentStyle({
    position: 'fixed',

    inset: 0,

    transition: 'opacity 0.15s cubic-bezier(.45,1.005,0,1.005)',

    opacity: 0.32,
    backgroundColor: vars.color.background['canvas-backdrop'],

    selectors: {
        '&[data-starting-style], &[data-ending-style]': {
            opacity: 0,
        },
    },
});

const SPACING = '2rem';

export const popup = componentStyle({
    position: 'fixed',

    top: '50%',
    left: '50%',

    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: vars.size.space['250'],

    transform: 'translate(-50%,-50%)',
    transitionDuration: '0.15s',

    transitionProperty: 'transform, opacity',
    borderRadius: vars.size.borderRadius[400],
    boxShadow: vars.shadow.xl,

    backgroundColor: vars.color.background['canvas-overlay'],
    padding: vars.size.space['300'],
    width: '28.75rem',
    maxWidth: calc.subtract('100vw', calc.multiply(SPACING, 2)),
    maxHeight: '80vh',

    '@supports': {
        '(max-height: 80svh)': { maxHeight: '80svh' },
    },

    selectors: {
        '&[data-starting-style], &[data-ending-style]': {
            transform: 'translate(-50%, -50%) scale(0.9)',
            opacity: 0,
        },
    },
});

export const title = componentStyle([
    typography({ style: 'heading5' }),
    foregrounds({ color: 'normal' }),
]);

export const description = componentStyle([
    typography({ style: 'subtitle1' }),
    foregrounds({ color: 'hint' }),
]);

export const header = componentStyle({
    width: '100%',
    overflowY: 'auto',
});

// A scroll container clips its children, so the body bleeds into the popup padding and gives the
// same amount back as padding. Focus rings of edge children fit inside, the scrollbar stays at the
// popup edge, and while scrolling the clip edge sits 12px from the header and footer.
export const body = componentStyle({
    alignSelf: 'stretch',
    marginBlock: calc.multiply(vars.size.space['100'], -1),
    marginInline: calc.multiply(vars.size.space['300'], -1),
    paddingBlock: vars.size.space['100'],
    paddingInline: vars.size.space['300'],
    overflowY: 'auto',
    scrollPaddingBlock: vars.size.space['250'],
});

export const footer = componentStyle({
    display: 'flex',
    alignItems: 'center',
    gap: vars.size.space[100],
    width: '100%',
});
