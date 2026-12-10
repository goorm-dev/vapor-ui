import { forwardRef } from 'react';

import { useRenderElement } from '~/hooks/use-render-element';
import { cn } from '~/utils/cn';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';

import * as styles from './list.css';

/* -------------------------------------------------------------------------------------------------
 * List.Root
 * -----------------------------------------------------------------------------------------------*/

/**
 * Root of the List compound component, which shows a group of related items separated by dividers. Renders a `<ul>` element.
 */
export const ListRoot = forwardRef<HTMLUListElement, ListRoot.Props>((props, ref) => {
    const { render, className, ...componentProps } = resolveStyles(props);

    return useRenderElement({
        ref,
        render,
        defaultTagName: 'ul',
        props: {
            // Safari VoiceOver drops list semantics when `list-style: none` is set, so restate the role.
            role: 'list',
            className: cn(styles.root, className),
            ...componentProps,
        },
    });
});
ListRoot.displayName = 'List.Root';

/* -------------------------------------------------------------------------------------------------
 * List.Item
 * -----------------------------------------------------------------------------------------------*/

/**
 * Item in the list, separated from the next item by a border. Renders a `<li>` element.
 */
export const ListItem = forwardRef<HTMLLIElement, ListItem.Props>((props, ref) => {
    const { render, className, ...componentProps } = resolveStyles(props);

    return useRenderElement({
        ref,
        render,
        defaultTagName: 'li',
        props: {
            className: cn(styles.item, className),
            ...componentProps,
        },
    });
});
ListItem.displayName = 'List.Item';

/* -----------------------------------------------------------------------------------------------*/

export namespace ListRoot {
    export type State = {};
    export type Props = VaporUIComponentProps<'ul', State>;
}

export namespace ListItem {
    export type State = {};
    export type Props = VaporUIComponentProps<'li', State>;
}
