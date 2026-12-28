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
 * Root of the TopBanner compound component, a full-width colored strip at the top of a page for a site-wide notice. Renders a `<div>` element.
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
 * Holds an icon inside the banner, sized to the height of one line of its text. Renders a `<div>` element.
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
 * Button that dismisses the banner. Renders a `<button>` element.
 */
export const TopBannerClose = forwardRef<HTMLButtonElement, TopBannerClose.Props>((props, ref) => {
    const {
        className,
        children = <CloseOutlineIcon />,
        'aria-label': ariaLabel = 'Close banner',
        size = 'md',
        colorPalette = 'secondary',
        variant = 'ghost',
        ...componentProps
    } = resolveStyles(props);

    return (
        <IconButton
            ref={ref}
            aria-label={ariaLabel}
            size={size}
            colorPalette={colorPalette}
            variant={variant}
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
