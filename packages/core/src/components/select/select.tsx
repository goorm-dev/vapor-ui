'use client';

import type { ReactElement, ReactNode } from 'react';
import { forwardRef } from 'react';

import { Select as BaseSelect } from '@base-ui/react/select';
import { ChevronDownOutlineIcon, ConfirmOutlineIcon } from '@vapor-ui/icons';

import { useRenderElement } from '~/hooks/use-render-element';
import { createContext } from '~/libs/create-context';
import { cn } from '~/utils/cn';
import { createRender } from '~/utils/create-renderer';
import { createSplitProps } from '~/utils/create-split-props';
import { createDataAttributes } from '~/utils/data-attributes';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';

import * as styles from './select.css';
import type { TriggerVariants } from './select.css';

const [SelectProvider, useSelectContext] = createContext<SelectContext>({
    name: 'SelectContext',
    providerName: 'SelectProvider',
    hookName: 'useSelectContext',
});

/* -------------------------------------------------------------------------------------------------
 * Select.Root
 * -----------------------------------------------------------------------------------------------*/

/**
 * Root of the Select compound component, which lets the user pick one option from a list in a popup. Manages the selected value and open state, and passes `size`, `invalid`, and `placeholder` to its parts. Doesn't render its own HTML element.
 */
export const SelectRoot = <Value,>(props: SelectRoot.Props<Value>) => {
    const [contextProps, otherProps] = createSplitProps<SelectContext>()(props, [
        'placeholder',
        'size',
        'invalid',
        'items',
        'required',
    ]);

    const { items, required } = contextProps;

    return (
        <SelectProvider value={contextProps}>
            <BaseSelect.Root items={items} required={required} {...otherProps} multiple={false} />
        </SelectProvider>
    );
};
SelectRoot.displayName = 'Select.Root';

/* -------------------------------------------------------------------------------------------------
 * Select.TriggerPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Button that opens the popup when clicked. Renders a `<button>` element.
 */
export const SelectTriggerPrimitive = forwardRef<HTMLButtonElement, SelectTriggerPrimitive.Props>(
    (props, ref) => {
        const {
            render = <button />,
            nativeButton = true,
            className,
            ...componentProps
        } = resolveStyles(props);

        const { size, invalid, required } = useSelectContext();
        const dataAttrs = createDataAttributes({ required, invalid });

        return (
            <BaseSelect.Trigger
                ref={ref}
                render={render}
                nativeButton={nativeButton}
                aria-required={required || undefined}
                aria-invalid={invalid || undefined}
                className={cn(styles.trigger({ size, invalid }), className)}
                {...dataAttrs}
                {...componentProps}
            />
        );
    },
);
SelectTriggerPrimitive.displayName = 'Select.TriggerPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.ValuePrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Shows the selected value inside the trigger, using the item's label from `items`, or the placeholder when nothing is selected. Renders a `<span>` element.
 */
export const SelectValuePrimitive = forwardRef<HTMLSpanElement, SelectValuePrimitive.Props>(
    (props, ref) => {
        const { className, children: childrenProp, ...componentProps } = resolveStyles(props);
        const { items, size, placeholder } = useSelectContext();

        const renderValue = (value: string) => {
            if (!items) return value;

            if (Array.isArray(items)) return items.find((item) => item.value === value)?.label;

            return (items as Record<string, ReactNode>)[value];
        };

        const children = (value: string) =>
            typeof childrenProp === 'function'
                ? childrenProp(value)
                : (childrenProp ?? renderValue(value) ?? placeholder);

        return (
            <BaseSelect.Value
                ref={ref}
                className={cn(styles.value({ size }), className)}
                {...componentProps}
            >
                {children}
            </BaseSelect.Value>
        );
    },
);
SelectValuePrimitive.displayName = 'Select.ValuePrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.PlaceholderPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Placeholder text shown in the trigger when nothing is selected. Renders a `<span>` element.
 *
 * @deprecated The `Select.PlaceholderPrimitive` component is deprecated and will be removed in a future release. Please use the `placeholder` prop on `Select.Root` instead and `data-placeholder` attribute for styling.
 */
export const SelectPlaceholderPrimitive = forwardRef<
    HTMLSpanElement,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- self-reference until the deprecated API is removed (VAPOR-408)
    SelectPlaceholderPrimitive.Props
>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseSelect.Value
            ref={ref}
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- self-reference until the deprecated API is removed (VAPOR-408)
            className={cn(styles.placeholder, className)}
            {...componentProps}
        />
    );
});
// eslint-disable-next-line @typescript-eslint/no-deprecated -- self-reference until the deprecated API is removed (VAPOR-408)
SelectPlaceholderPrimitive.displayName = 'Select.PlaceholderPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.TriggerIconPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Chevron icon in the trigger that shows the popup can be opened. Renders a `<span>` element.
 */
export const SelectTriggerIconPrimitive = forwardRef<
    HTMLSpanElement,
    SelectTriggerIconPrimitive.Props
>((props, ref) => {
    const { className, children: childrenProp, ...componentProps } = resolveStyles(props);

    const { size } = useSelectContext();

    const childrenRender = createRender(childrenProp, <ChevronDownOutlineIcon />);
    const children = useRenderElement({
        render: childrenRender,
        props: { width: '100%', height: '100%' },
    });

    return (
        <BaseSelect.Icon
            ref={ref}
            className={cn(styles.triggerIcon({ size }), className)}
            {...componentProps}
        >
            {children}
        </BaseSelect.Icon>
    );
});
SelectTriggerIconPrimitive.displayName = 'Select.TriggerIconPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.Trigger
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Select.TriggerPrimitive`, `Select.ValuePrimitive`, and `Select.TriggerIconPrimitive` into a single part that shows the selected value and a chevron icon. Renders a `<button>` element.
 */
export const SelectTrigger = forwardRef<HTMLButtonElement, SelectTrigger.Props>((props, ref) => {
    return (
        <SelectTriggerPrimitive ref={ref} {...props}>
            <SelectValuePrimitive />
            <SelectTriggerIconPrimitive />
        </SelectTriggerPrimitive>
    );
});
SelectTrigger.displayName = 'Select.Trigger';

/* -------------------------------------------------------------------------------------------------
 * Select.PortalPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Portal container that renders the popup outside the normal DOM hierarchy. Renders a `<div>` element.
 */
export const SelectPortalPrimitive = forwardRef<HTMLDivElement, SelectPortalPrimitive.Props>(
    (props, ref) => {
        const componentProps = resolveStyles(props);

        return <BaseSelect.Portal ref={ref} {...componentProps} />;
    },
);
SelectPortalPrimitive.displayName = 'Select.PortalPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.PositionerPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Positions the popup against its trigger and keeps it inside the viewport. Renders a `<div>` element.
 */
export const SelectPositionerPrimitive = forwardRef<
    HTMLDivElement,
    SelectPositionerPrimitive.Props
>((props, ref) => {
    const {
        side = 'bottom',
        align = 'start',
        sideOffset = 4,
        alignItemWithTrigger = false,
        className,
        ...componentProps
    } = resolveStyles(props);

    return (
        <BaseSelect.Positioner
            ref={ref}
            side={side}
            align={align}
            sideOffset={sideOffset}
            alignItemWithTrigger={alignItemWithTrigger}
            className={cn(styles.positioner, className)}
            {...componentProps}
        />
    );
});
SelectPositionerPrimitive.displayName = 'Select.PositionerPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.PopupPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * The popup panel that holds the options. Renders a `<div>` element.
 */
export const SelectPopupPrimitive = forwardRef<HTMLDivElement, SelectPopupPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseSelect.Popup
                ref={ref}
                className={cn(styles.popup, className)}
                {...componentProps}
            />
        );
    },
);
SelectPopupPrimitive.displayName = 'Select.PopupPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.Popup
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Select.PortalPrimitive`, `Select.PositionerPrimitive`, and `Select.PopupPrimitive` into a single part. Use `portalElement` or `positionerElement` to replace the portal or positioner. Renders a `<div>` element.
 */
export const SelectPopup = forwardRef<HTMLDivElement, SelectPopup.Props>(
    ({ portalElement, positionerElement, ...props }, ref) => {
        const popup = <SelectPopupPrimitive ref={ref} {...props} />;

        const positionerRender = createRender(positionerElement, <SelectPositionerPrimitive />);
        const positioner = useRenderElement({
            render: positionerRender,
            props: { children: popup },
        });

        const portalRender = createRender(portalElement, <SelectPortalPrimitive />);
        const portal = useRenderElement({
            render: portalRender,
            props: { children: positioner },
        });

        return portal;
    },
);
SelectPopup.displayName = 'Select.Popup';

/* -------------------------------------------------------------------------------------------------
 * Select.ItemPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Option in the popup that the user can select. Renders a `<div>` element.
 */
export const SelectItemPrimitive = forwardRef<HTMLElement, SelectItemPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseSelect.Item ref={ref} className={cn(styles.item, className)} {...componentProps} />
        );
    },
);
SelectItemPrimitive.displayName = 'Select.ItemPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.ItemIndicatorPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Check mark shown while the item is selected. Renders a `<span>` element.
 */
export const SelectItemIndicatorPrimitive = forwardRef<
    HTMLSpanElement,
    SelectItemIndicatorPrimitive.Props
>((props, ref) => {
    const { className, children: childrenProp, ...componentProps } = resolveStyles(props);

    const childrenRender = createRender(childrenProp, <ConfirmOutlineIcon />);
    const children = useRenderElement({
        render: childrenRender,
    });

    return (
        <BaseSelect.ItemIndicator
            ref={ref}
            className={cn(styles.itemIndicator, className)}
            {...componentProps}
        >
            {children}
        </BaseSelect.ItemIndicator>
    );
});
SelectItemIndicatorPrimitive.displayName = 'Select.ItemIndicatorPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Select.Item
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Select.ItemPrimitive` and `Select.ItemIndicatorPrimitive` into a single part, with the check mark after the label. Renders a `<div>` element.
 */
export const SelectItem = forwardRef<HTMLElement, SelectItem.Props>((props, ref) => {
    const { children, ...componentProps } = props;

    return (
        <SelectItemPrimitive ref={ref} {...componentProps}>
            {children}

            <SelectItemIndicatorPrimitive />
        </SelectItemPrimitive>
    );
});
SelectItem.displayName = 'Select.Item';

/* -------------------------------------------------------------------------------------------------
 * Select.Group
 * -----------------------------------------------------------------------------------------------*/

/**
 * Groups related options under a `Select.GroupLabel`. Renders a `<div>` element.
 */
export const SelectGroup = forwardRef<HTMLDivElement, SelectGroup.Props>((props, ref) => {
    const componentProps = resolveStyles(props);

    return <BaseSelect.Group ref={ref} {...componentProps} />;
});
SelectGroup.displayName = 'Select.Group';

/* -------------------------------------------------------------------------------------------------
 * Select.GroupLabel
 * -----------------------------------------------------------------------------------------------*/

/**
 * Label for a group of options, announced to assistive technologies. Renders a `<div>` element.
 */
export const SelectGroupLabel = forwardRef<HTMLDivElement, SelectGroupLabel.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseSelect.GroupLabel
            ref={ref}
            className={cn(styles.groupLabel, className)}
            {...componentProps}
        />
    );
});
SelectGroupLabel.displayName = 'Select.GroupLabel';

/* -------------------------------------------------------------------------------------------------
 * Select.Separator
 * -----------------------------------------------------------------------------------------------*/

/**
 * Line that visually separates groups of options. Renders a `<div>` element.
 */
export const SelectSeparator = forwardRef<HTMLDivElement, SelectSeparator.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseSelect.Separator
            ref={ref}
            className={cn(styles.separator, className)}
            {...componentProps}
        />
    );
});
SelectSeparator.displayName = 'Select.Separator';

/* -----------------------------------------------------------------------------------------------*/

type SelectVariants = TriggerVariants;
type SelectContext = Pick<SelectRoot.Props<unknown>, 'items' | 'required' | 'placeholder'> &
    SelectVariants;

export interface SelectRootProps<Value = unknown>
    extends SelectVariants, Omit<BaseSelect.Root.Props<Value, false>, 'multiple'> {
    /**
     * Text shown in the trigger when no value is selected. The `children` of `Select.ValuePrimitive`, or the label of an item whose value is `null` in `items`, takes precedence over it.
     */
    placeholder?: ReactNode;

    /**
     * Parts of the select, such as `Select.Trigger` and `Select.Popup`.
     */
    children?: BaseSelect.Root.Props<Value, false>['children'];
}

export namespace SelectRoot {
    export type State = BaseSelect.Root.State;
    export type Props<Value = unknown> = SelectRootProps<Value>;

    export type Actions = BaseSelect.Root.Actions;
    export type ChangeEventDetails = BaseSelect.Root.ChangeEventDetails;
}

export namespace SelectTriggerPrimitive {
    export type State = BaseSelect.Trigger.State;
    export interface Props extends VaporUIComponentProps<typeof BaseSelect.Trigger, State> {
        /**
         * Content shown inside the trigger, such as `Select.ValuePrimitive` and `Select.TriggerIconPrimitive`.
         */
        children?: BaseSelect.Trigger.Props['children'];
    }
}

export namespace SelectTrigger {
    export type State = SelectTriggerPrimitive.State;
    export interface Props extends SelectTriggerPrimitive.Props {
        /**
         * Not rendered: the trigger always shows the selected value and a chevron icon. Use `Select.TriggerPrimitive` to compose custom content.
         */
        children?: BaseSelect.Trigger.Props['children'];
    }
}

export namespace SelectValuePrimitive {
    export type State = BaseSelect.Value.State;
    export type Props = Omit<VaporUIComponentProps<typeof BaseSelect.Value, State>, 'placeholder'>;
}

export namespace SelectPlaceholderPrimitive {
    export type State = {};
    export type Props = VaporUIComponentProps<'span', State>;
}

export namespace SelectTriggerIconPrimitive {
    export type State = BaseSelect.Icon.State;
    export interface Props extends VaporUIComponentProps<typeof BaseSelect.Icon, State> {
        /**
         * Icon shown in place of the default chevron icon.
         */
        children?: BaseSelect.Icon.Props['children'];
    }
}

export namespace SelectPortalPrimitive {
    export type State = BaseSelect.Portal.State;
    export type Props = VaporUIComponentProps<typeof BaseSelect.Portal, State>;
}

export namespace SelectPositionerPrimitive {
    export type State = BaseSelect.Positioner.State;
    export type Props = VaporUIComponentProps<typeof BaseSelect.Positioner, State>;
}

export namespace SelectPopupPrimitive {
    export type State = BaseSelect.Popup.State;
    export interface Props extends VaporUIComponentProps<typeof BaseSelect.Popup, State> {
        /**
         * Options shown in the popup, such as `Select.Item`, `Select.Group`, or `Select.Separator`.
         */
        children?: BaseSelect.Popup.Props['children'];
    }
}

export interface SelectPopupProps extends SelectPopupPrimitive.Props {
    /**
     * Replaces the default `Select.PortalPrimitive`. Use to change the portal container.
     */
    portalElement?: ReactElement<SelectPortalPrimitive.Props>;
    /**
     * Replaces the default `Select.PositionerPrimitive`. Use to change the side, alignment, or offset of the popup.
     */
    positionerElement?: ReactElement<SelectPositionerPrimitive.Props>;
}

export namespace SelectPopup {
    export type State = SelectPopupPrimitive.State;
    export type Props = SelectPopupProps;
}

export namespace SelectItemPrimitive {
    export type State = BaseSelect.Item.State;
    export interface Props extends VaporUIComponentProps<typeof BaseSelect.Item, State> {
        /**
         * Content shown inside the option, such as its label and `Select.ItemIndicatorPrimitive`.
         */
        children?: BaseSelect.Item.Props['children'];
    }
}

export namespace SelectItem {
    export type State = SelectItemPrimitive.State;
    export interface Props extends SelectItemPrimitive.Props {
        /**
         * Label of the option, such as its text or an icon with text. The check mark is added after it.
         */
        children?: BaseSelect.Item.Props['children'];
    }
}

export namespace SelectItemIndicatorPrimitive {
    export type State = BaseSelect.ItemIndicator.State;
    export interface Props extends VaporUIComponentProps<typeof BaseSelect.ItemIndicator, State> {
        /**
         * Icon shown in place of the default check icon.
         */
        children?: BaseSelect.ItemIndicator.Props['children'];
    }
}

export namespace SelectGroup {
    export type State = BaseSelect.Group.State;
    export type Props = VaporUIComponentProps<typeof BaseSelect.Group, State>;
}

export namespace SelectGroupLabel {
    export type State = BaseSelect.GroupLabel.State;
    export type Props = VaporUIComponentProps<typeof BaseSelect.GroupLabel, State>;
}

export namespace SelectSeparator {
    export type State = BaseSelect.Separator.State;
    export type Props = VaporUIComponentProps<typeof BaseSelect.Separator, State>;
}
