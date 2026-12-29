import { foregrounds } from '~/styles/mixins/foreground.css';
import { componentStyle } from '~/styles/mixins/layer-style.css';
import { typography } from '~/styles/mixins/typography.css';
import { vars } from '~/styles/themes.css';

export const root = componentStyle({
    display: 'flex',
    flexDirection: 'column',
    margin: 0,
    padding: 0,
    listStyle: 'none',
});

export const item = componentStyle([
    typography({ style: 'body2' }),
    foregrounds({ color: 'normal' }),
    {
        alignContent: 'center',
        paddingBlock: vars.size.space[100],
        paddingInline: vars.size.space[200],
        minHeight: vars.size.dimension[500],

        selectors: {
            // The last item has no divider, so a List inside Card.Root does not double the card border.
            '&:not(:last-child)': {
                borderBottom: `1px solid ${vars.color.border.normal}`,
            },
        },
    },
]);
