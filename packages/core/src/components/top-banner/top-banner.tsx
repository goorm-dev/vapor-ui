import { forwardRef } from 'react';

import { CloseOutlineIcon } from '@vapor-ui/icons';

import { useRenderElement } from '~/hooks/use-render-element';
import { cn } from '~/utils/cn';
import { createSplitProps } from '~/utils/create-split-props';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';

import { IconButton } from '../icon-button';
import type { TopBannerVariants } from './top-banner.css';
import * as styles from './top-banner.css';

/* -------------------------------------------------------------------------------------------------
 * TopBannerRoot
 * -----------------------------------------------------------------------------------------------*/

/**
 * Root of the TopBanner compound component, a full-width colored strip at the top of a page for a site-wide notice. Sets the colors and padding only; it does not place its children, so lay out the content and Close yourself. Has no `role`, so add `role="status"` when the notice must be announced as it appears. Renders a `<div>` element.
 */
export const TopBannerRoot = forwardRef<HTMLDivElement, TopBannerRoot.Props>((props, ref) => {
    const { render, className, ...componentProps } = resolveStyles(props);
    const [variantProps, otherProps] = createSplitProps<TopBannerVariants>()(componentProps, [
        'colorPalette',
    ]);

    return useRenderElement({
        ref,
        render,
        defaultTagName: 'div',
        props: {
            className: cn(styles.root(variantProps), className),
            ...otherProps,
        },
    });
});
TopBannerRoot.displayName = 'TopBannerRoot';

/* -------------------------------------------------------------------------------------------------
 * TopBannerIcon
 * -----------------------------------------------------------------------------------------------*/

/**
 * Holds an icon, sized to the height of one line of text so it lines up with the first line of the message. Does not place itself; put it next to the message in your own layout. Renders a `<div>` element.
 */
export const TopBannerIcon = forwardRef<HTMLDivElement, TopBannerIcon.Props>((props, ref) => {
    const { render, className, ...componentProps } = resolveStyles(props);

    return useRenderElement({
        ref,
        render,
        defaultTagName: 'div',
        props: {
            className: cn(styles.icon, className),
            ...componentProps,
        },
    });
});
TopBannerIcon.displayName = 'TopBannerIcon';

/* -------------------------------------------------------------------------------------------------
 * TopBannerClose
 * -----------------------------------------------------------------------------------------------*/

/**
 * Button that the user presses to dismiss the banner. Not positioned by the banner; place it in your own layout. Shows a close icon and is labelled "Close banner" by default; pass `children` or `aria-label` to replace them. The banner keeps no open state, so hide it yourself in `onClick`. Renders a `<button>` element.
 */
export const TopBannerClose = forwardRef<HTMLButtonElement, TopBannerClose.Props>((props, ref) => {
    const {
        className,
        children = <CloseOutlineIcon />,
        'aria-label': ariaLabel = 'Close banner',
        ...componentProps
    } = resolveStyles(props);

    return (
        <IconButton
            ref={ref}
            aria-label={ariaLabel}
            size="sm"
            colorPalette="secondary"
            variant="ghost"
            className={cn(styles.close, className)}
            {...componentProps}
        >
            {children}
        </IconButton>
    );
});
TopBannerClose.displayName = 'TopBannerClose';

/* -------------------------------------------------------------------------------------------------
 * TopBanner Compound Component
 * -----------------------------------------------------------------------------------------------*/

export namespace TopBannerRoot {
    export type State = {};
    export type Props = VaporUIComponentProps<'div', State> & TopBannerVariants;
}

export namespace TopBannerIcon {
    export type State = {};
    export type Props = VaporUIComponentProps<'div', State>;
}

export namespace TopBannerClose {
    export type State = IconButton.State;
    export type Props = IconButton.Props;
}
