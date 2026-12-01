'use client';

import type { ReactNode, RefObject } from 'react';
import { forwardRef, isValidElement, useCallback, useEffect, useRef, useState } from 'react';

import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { useMergedRefs } from '@base-ui/utils/useMergedRefs';
import {
    ChevronDownOutlineIcon,
    ConfirmOutlineIcon,
    ErrorCircleIcon,
    SearchOutlineIcon,
} from '@vapor-ui/icons';

import { useFieldRequired } from '~/components/field/field';
import { useIsoLayoutEffect } from '~/hooks/use-iso-layout-effect';
import { useRenderElement } from '~/hooks/use-render-element';
import { createContext } from '~/libs/create-context';
import { cn } from '~/utils/cn';
import { createRender } from '~/utils/create-renderer';
import { createSplitProps } from '~/utils/create-split-props';
import { createDataAttributes } from '~/utils/data-attributes';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';
import { warn } from '~/utils/warn';

import * as styles from './combobox.css';
import type { InputGroupVariants } from './combobox.css';

const [ComboboxProvider, useComboboxContext] = createContext<ComboboxContext>({
    name: 'ComboboxContext',
    providerName: 'ComboboxProvider',
    hookName: 'useComboboxContext',
});

/**
 * Wraps each item renderer function in a `Collection`, which is what makes Base UI filter the items. Base UI does this itself only when a function is the sole child.
 */
const withCollections = (nodes: unknown[]) =>
    nodes.map((node, index) =>
        typeof node === 'function' ? (
            <BaseCombobox.Collection key={index}>
                {node as ComboboxItemRenderer}
            </BaseCombobox.Collection>
        ) : (
            (node as ReactNode)
        ),
    );

/**
 * Applies the full-size rule only to the default icon, so an icon passed as a child keeps its own size.
 */
const defaultIconProps = (children: ReactNode) =>
    isValidElement(children) ? undefined : { width: '100%', height: '100%' };

/**
 * Splits the direct children of `Combobox.Popup` into the fixed order it renders them in: search field, empty message, then the list. A search field or empty message wrapped in another component is not recognized and stays in the list.
 */
const sortPopupChildren = (nodes: unknown[]) => {
    const sorted = { fields: [] as ReactNode[], empties: [] as ReactNode[], rest: [] as unknown[] };

    for (const node of nodes) {
        const type = isValidElement(node) ? node.type : undefined;

        if (type === ComboboxInputGroup || type === ComboboxInputGroupPrimitive) {
            sorted.fields.push(node as ReactNode);
        } else if (type === ComboboxEmpty) {
            sorted.empties.push(node as ReactNode);
        } else {
            sorted.rest.push(node);
        }
    }

    return sorted;
};

/* -------------------------------------------------------------------------------------------------
 * Combobox.Root
 * -----------------------------------------------------------------------------------------------*/

/**
 * Root of the Combobox compound component, which lets the user type to filter a list in a popup and pick one option. Manages the selected value, input text, and open state, and passes `size`, `invalid`, `placeholder`, `side`, `align`, and the accessible name to its parts. Doesn't render its own HTML element.
 */
export const ComboboxRoot = <Value,>(props: ComboboxRoot.Props<Value>) => {
    const {
        side = 'bottom',
        align = 'start',
        onInputValueChange,
        onOpenChange,
        onValueChange,
        ...componentProps
    } = props;

    const [contextProps, otherProps] = createSplitProps<
        Omit<
            ComboboxContext,
            'side' | 'align' | 'inPopup' | 'inputValue' | 'inputRef' | 'clearInputText'
        >
    >()(componentProps, [
        'size',
        'invalid',
        'placeholder',
        'readOnly',
        'aria-label',
        'aria-labelledby',
    ]);

    useFieldRequired(otherProps.required);

    const inputRef = useRef<HTMLInputElement>(null);
    const keepSelectionRef = useRef(false);
    const [inputValueState, setInputValueState] = useState(
        String(otherProps.defaultInputValue ?? ''),
    );
    const inputValue = String(otherProps.inputValue ?? inputValueState);

    // Without `defaultInputValue`, Base UI seeds a top-level input from the selected label without calling `onInputValueChange`.
    useIsoLayoutEffect(() => {
        if (inputRef.current) setInputValueState(inputRef.current.value);
    }, []);

    const handleInputValueChange: ComboboxRoot.Props<Value>['onInputValueChange'] = (
        value,
        eventDetails,
    ) => {
        onInputValueChange?.(value, eventDetails);
        if (!eventDetails.isCanceled) setInputValueState(value);
    };

    const handleOpenChange: ComboboxRoot.Props<Value>['onOpenChange'] = (open, eventDetails) => {
        // Base UI also closes the popup in the same input-clear change, which it already refuses once the selection is kept.
        if (keepSelectionRef.current && eventDetails.reason === 'input-clear') {
            return eventDetails.cancel();
        }
        onOpenChange?.(open, eventDetails);
    };

    const handleValueChange: ComboboxRoot.Props<Value>['onValueChange'] = (value, eventDetails) => {
        // Base UI clears the selection when a top-level input is emptied. Clearing only the text keeps it.
        if (keepSelectionRef.current) return eventDetails.cancel();
        onValueChange?.(value, eventDetails);
    };

    // Sets the value through the native setter so React sees a change, then dispatches `input` so Base UI's own onChange runs (reason `input-change`).
    const clearInputText = () => {
        const input = inputRef.current;
        if (!input || input.disabled) return;

        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

        keepSelectionRef.current = true;
        try {
            setValue?.call(input, '');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        } finally {
            keepSelectionRef.current = false;
        }
        input.focus();
    };

    return (
        <ComboboxProvider
            value={{ ...contextProps, side, align, inputValue, inputRef, clearInputText }}
        >
            <BaseCombobox.Root
                {...otherProps}
                onInputValueChange={handleInputValueChange}
                onOpenChange={handleOpenChange}
                onValueChange={handleValueChange}
                readOnly={contextProps.readOnly}
                multiple={false}
            />
        </ComboboxProvider>
    );
};
ComboboxRoot.displayName = 'Combobox.Root';

/* -------------------------------------------------------------------------------------------------
 * Combobox.InputGroupPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Frame that holds the search icon, input, and clear button. The popup anchors to it when it sits outside `Combobox.Popup`. Renders a `<div>` element.
 */
export const ComboboxInputGroupPrimitive = forwardRef<
    HTMLDivElement,
    ComboboxInputGroupPrimitive.Props
>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    const { size, invalid, inPopup } = useComboboxContext();
    const dataAttrs = createDataAttributes({ invalid });

    return (
        <BaseCombobox.InputGroup
            ref={ref}
            className={cn(styles.inputGroup({ size, invalid }), className)}
            {...dataAttrs}
            // Base UI adds `data-invalid` from the Field state. The search field in the popup never shows it.
            {...(inPopup ? { 'data-invalid': undefined } : undefined)}
            {...componentProps}
        />
    );
});
ComboboxInputGroupPrimitive.displayName = 'Combobox.InputGroupPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.InputIconPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Icon shown before the input, a magnifier by default. Hidden from assistive technologies. Renders a `<span>` element.
 */
export const ComboboxInputIconPrimitive = forwardRef<
    HTMLSpanElement,
    ComboboxInputIconPrimitive.Props
>((props, ref) => {
    const { render, className, children: childrenProp, ...componentProps } = resolveStyles(props);

    const { size } = useComboboxContext();

    const childrenRender = createRender(childrenProp, <SearchOutlineIcon />);
    const children = useRenderElement({
        render: childrenRender,
        props: defaultIconProps(childrenProp),
    });

    return useRenderElement({
        ref,
        render,
        defaultTagName: 'span',
        props: {
            'aria-hidden': true,
            className: cn(styles.icon({ size }), className),
            children,
            ...componentProps,
        },
    });
});
ComboboxInputIconPrimitive.displayName = 'Combobox.InputIconPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.InputPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Text field where the user types to filter the options. Takes `placeholder` from `Combobox.Root` unless it has its own, and the accessible name from the surrounding `Field.Label` or the `aria-label` and `aria-labelledby` of `Combobox.Root`. Renders an `<input>` element.
 */
export const ComboboxInputPrimitive = forwardRef<HTMLInputElement, ComboboxInputPrimitive.Props>(
    (props, ref) => {
        const { placeholder: placeholderProp, className, ...componentProps } = resolveStyles(props);

        const context = useComboboxContext();
        const { size, invalid } = context;

        const placeholder = placeholderProp ?? context.placeholder;
        const dataAttrs = createDataAttributes({ invalid });
        const composedRef = useMergedRefs(ref, context.inputRef);

        return (
            <BaseCombobox.Input
                ref={composedRef}
                placeholder={placeholder}
                aria-label={context['aria-label']}
                aria-labelledby={context['aria-labelledby']}
                aria-invalid={invalid || undefined}
                className={cn(styles.input({ size }), className)}
                {...dataAttrs}
                {...componentProps}
            />
        );
    },
);
ComboboxInputPrimitive.displayName = 'Combobox.InputPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ClearPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Button that clears the input text and the selected value, then focuses the input. Shown while the input has text or a value is selected. Renders a `<button>` element.
 */
export const ComboboxClearPrimitive = forwardRef<HTMLButtonElement, ComboboxClearPrimitive.Props>(
    (props, ref) => {
        const {
            'aria-label': ariaLabel = 'Clear',
            className,
            children: childrenProp,
            onClick,
            ...componentProps
        } = resolveStyles(props);

        const { size, readOnly, inPopup, inputValue, clearInputText } = useComboboxContext();

        const childrenRender = createRender(childrenProp, <ErrorCircleIcon />);
        const children = useRenderElement({
            render: childrenRender,
            props: defaultIconProps(childrenProp),
        });

        if (readOnly) return null;

        // Base UI shows its own button only while a value is selected, so it stays mounted and this decides.
        return (
            <BaseCombobox.Value>
                {(selectedValue) =>
                    inputValue !== '' || selectedValue != null ? (
                        <BaseCombobox.Clear
                            ref={ref}
                            aria-label={ariaLabel}
                            // Top level: Escape on the closed input clears. In the popup, Tab is the only keyboard way.
                            tabIndex={inPopup ? 0 : -1}
                            className={cn(styles.icon({ size }), styles.clear, className)}
                            {...componentProps}
                            onClick={(event) => {
                                onClick?.(event);
                                // Base UI would report a null-to-null `onValueChange` here.
                                if (selectedValue == null) {
                                    event.preventBaseUIHandler();
                                    clearInputText();
                                }
                            }}
                            keepMounted
                        >
                            {children}
                        </BaseCombobox.Clear>
                    ) : null
                }
            </BaseCombobox.Value>
        );
    },
);
ComboboxClearPrimitive.displayName = 'Combobox.ClearPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ClearInputPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Button that clears the input text and keeps the selected value, then focuses the input. Shown while the input has text. Renders a `<button>` element.
 */
export const ComboboxClearInputPrimitive = forwardRef<
    HTMLButtonElement,
    ComboboxClearInputPrimitive.Props
>((props, ref) => {
    const {
        'aria-label': ariaLabel = 'Clear search',
        className,
        children: childrenProp,
        onClick,
        ...componentProps
    } = resolveStyles(props);

    const { size, readOnly, inPopup, inputValue, clearInputText } = useComboboxContext();

    const childrenRender = createRender(childrenProp, <ErrorCircleIcon />);
    const children = useRenderElement({
        render: childrenRender,
        props: defaultIconProps(childrenProp),
    });

    if (readOnly || inputValue === '') return null;

    // Base UI Clear gives the disabled state and focus handling, but its own click also clears the selection.
    return (
        <BaseCombobox.Clear
            ref={ref}
            aria-label={ariaLabel}
            tabIndex={inPopup ? 0 : -1}
            className={cn(styles.icon({ size }), styles.clear, className)}
            {...componentProps}
            onClick={(event) => {
                onClick?.(event);
                event.preventBaseUIHandler();
                clearInputText();
            }}
            keepMounted
        >
            {children}
        </BaseCombobox.Clear>
    );
});
ComboboxClearInputPrimitive.displayName = 'Combobox.ClearInputPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.TriggerPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Field-styled button that opens the popup, for the pattern where the search input sits inside `Combobox.Popup`. Takes the accessible name from the `aria-label` and `aria-labelledby` of `Combobox.Root`. Renders a `<button>` element.
 */
export const ComboboxTriggerPrimitive = forwardRef<
    HTMLButtonElement,
    ComboboxTriggerPrimitive.Props
>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    const context = useComboboxContext();
    const { size, invalid } = context;
    const dataAttrs = createDataAttributes({ invalid });

    return (
        <BaseCombobox.Trigger
            ref={ref}
            aria-label={context['aria-label']}
            aria-labelledby={context['aria-labelledby']}
            aria-invalid={invalid || undefined}
            className={cn(styles.trigger({ size, invalid }), className)}
            {...dataAttrs}
            {...componentProps}
        />
    );
});
ComboboxTriggerPrimitive.displayName = 'Combobox.TriggerPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ValuePrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Shows the label of the selected option inside the trigger, or `placeholder` from `Combobox.Root` while nothing is selected. Renders a `<span>` element.
 */
export const ComboboxValuePrimitive = forwardRef<HTMLSpanElement, ComboboxValuePrimitive.Props>(
    (props, ref) => {
        const { render, className, children, ...componentProps } = resolveStyles(props);

        const { size, placeholder } = useComboboxContext();

        return useRenderElement({
            ref,
            render,
            defaultTagName: 'span',
            props: {
                className: cn(styles.value({ size }), className),
                children: (
                    <BaseCombobox.Value placeholder={placeholder}>{children}</BaseCombobox.Value>
                ),
                ...componentProps,
            },
        });
    },
);
ComboboxValuePrimitive.displayName = 'Combobox.ValuePrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.TriggerIconPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Chevron icon in the trigger that shows the popup can be opened. Renders a `<span>` element.
 */
export const ComboboxTriggerIconPrimitive = forwardRef<
    HTMLSpanElement,
    ComboboxTriggerIconPrimitive.Props
>((props, ref) => {
    const { className, children: childrenProp, ...componentProps } = resolveStyles(props);

    const { size } = useComboboxContext();

    const childrenRender = createRender(childrenProp, <ChevronDownOutlineIcon />);
    const children = useRenderElement({
        render: childrenRender,
        props: defaultIconProps(childrenProp),
    });

    return (
        <BaseCombobox.Icon
            ref={ref}
            className={cn(styles.icon({ size }), className)}
            {...componentProps}
        >
            {children}
        </BaseCombobox.Icon>
    );
});
ComboboxTriggerIconPrimitive.displayName = 'Combobox.TriggerIconPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Trigger
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Combobox.TriggerPrimitive`, `Combobox.ValuePrimitive`, and `Combobox.TriggerIconPrimitive` into a single part that shows the selected option and a chevron icon. Put a `Combobox.InputGroup` inside `Combobox.Popup` to search from the popup. Renders a `<button>` element.
 */
export const ComboboxTrigger = forwardRef<HTMLButtonElement, ComboboxTrigger.Props>(
    (props, ref) => {
        return (
            <ComboboxTriggerPrimitive ref={ref} {...props}>
                <ComboboxValuePrimitive />
                <ComboboxTriggerIconPrimitive />
            </ComboboxTriggerPrimitive>
        );
    },
);
ComboboxTrigger.displayName = 'Combobox.Trigger';

/* -------------------------------------------------------------------------------------------------
 * Combobox.InputGroup
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Combobox.InputGroupPrimitive`, `Combobox.InputIconPrimitive`, `Combobox.InputPrimitive`, and a clear button into a single part. The clear button is `Combobox.ClearPrimitive` at the top level, which clears the text and the selection, and `Combobox.ClearInputPrimitive` inside `Combobox.Popup`, which clears only the text. Use it at the top level so the input opens the popup, or as a direct child of `Combobox.Popup` to search from a `Combobox.Trigger`. Use the primitives to change what it holds. Renders a `<div>` element.
 */
export const ComboboxInputGroup = forwardRef<HTMLDivElement, ComboboxInputGroup.Props>(
    (props, ref) => {
        const { placeholder, ...componentProps } = props;

        const { inPopup } = useComboboxContext();

        return (
            <ComboboxInputGroupPrimitive ref={ref} {...componentProps}>
                <ComboboxInputIconPrimitive />
                <ComboboxInputPrimitive placeholder={placeholder} />
                {inPopup ? <ComboboxClearInputPrimitive /> : <ComboboxClearPrimitive />}
            </ComboboxInputGroupPrimitive>
        );
    },
);
ComboboxInputGroup.displayName = 'Combobox.InputGroup';

/* -------------------------------------------------------------------------------------------------
 * Combobox.PortalPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Portal container that renders the popup outside the normal DOM hierarchy. Renders a `<div>` element.
 */
export const ComboboxPortalPrimitive = forwardRef<HTMLDivElement, ComboboxPortalPrimitive.Props>(
    (props, ref) => {
        const componentProps = resolveStyles(props);

        return <BaseCombobox.Portal ref={ref} {...componentProps} />;
    },
);
ComboboxPortalPrimitive.displayName = 'Combobox.PortalPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.PositionerPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Positions the popup against the input group or the trigger and keeps it inside the viewport. Takes `side` and `align` from `Combobox.Root` unless it has its own. Renders a `<div>` element.
 */
export const ComboboxPositionerPrimitive = forwardRef<
    HTMLDivElement,
    ComboboxPositionerPrimitive.Props
>((props, ref) => {
    const { sideOffset = 4, className, ...componentProps } = resolveStyles(props);

    const { side: contextSide, align: contextAlign } = useComboboxContext();

    // `??` also covers an explicit `undefined` on this part, which falls back to Root like an omitted prop.
    const side = componentProps.side ?? contextSide;
    const align = componentProps.align ?? contextAlign;

    return (
        <BaseCombobox.Positioner
            ref={ref}
            sideOffset={sideOffset}
            className={cn(styles.positioner, className)}
            {...componentProps}
            side={side}
            align={align}
        />
    );
});
ComboboxPositionerPrimitive.displayName = 'Combobox.PositionerPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.PopupPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * The popup panel that holds the list. Resets `placeholder` and `invalid` for the parts inside it, so a search input here never shows the trigger's placeholder or invalid border. Renders a `<div>` element.
 */
export const ComboboxPopupPrimitive = forwardRef<HTMLDivElement, ComboboxPopupPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        const context = useComboboxContext();

        const popupRef = useRef<HTMLDivElement | null>(null);
        const mergedRef = useCallback(
            (node: HTMLDivElement | null) => {
                popupRef.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            },
            [ref],
        );

        // A search input inside the popup makes Base UI render it as a dialog, which needs a name.
        useEffect(() => {
            if (process.env.NODE_ENV === 'production') return;

            const node = popupRef.current;
            if (node?.getAttribute('role') !== 'dialog') return;
            if (node.hasAttribute('aria-label') || node.hasAttribute('aria-labelledby')) return;

            warn(
                'Combobox.Popup is a dialog without an accessible name. Pass `aria-label` or `aria-labelledby` to `Combobox.Root` (needed even with `Field.Label`). Also keep the search `Combobox.InputGroup` a direct child of `Combobox.Popup`, not inside a Fragment or another component, and pass `aria-label` to `Combobox.PopupPrimitive` when composing primitives.',
            );
        });

        return (
            <ComboboxProvider
                value={{ ...context, placeholder: undefined, invalid: false, inPopup: true }}
            >
                <BaseCombobox.Popup
                    ref={mergedRef}
                    className={cn(styles.popup, className)}
                    {...componentProps}
                />
            </ComboboxProvider>
        );
    },
);
ComboboxPopupPrimitive.displayName = 'Combobox.PopupPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ListPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Scrollable container for the options. Sets `data-has-value` while an option is selected, which reserves the space for the check marks in its items. Renders a `<div>` element.
 */
export const ComboboxListPrimitive = forwardRef<HTMLDivElement, ComboboxListPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseCombobox.Value>
                {(selected: unknown) => (
                    <BaseCombobox.List
                        ref={ref}
                        data-has-value={selected != null ? '' : undefined}
                        className={cn(styles.list, className)}
                        {...componentProps}
                    />
                )}
            </BaseCombobox.Value>
        );
    },
);
ComboboxListPrimitive.displayName = 'Combobox.ListPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Popup
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Combobox.PortalPrimitive`, `Combobox.PositionerPrimitive`, `Combobox.PopupPrimitive`, and `Combobox.ListPrimitive` into a single part that opens against the input group or the trigger, below it and aligned to its start unless `Combobox.Root` sets `side` or `align`. Direct children are sorted: a `Combobox.InputGroup` first, then `Combobox.Empty`, then everything else in the list. Use the primitives to change the offset or container. Renders a `<div>` element.
 */
export const ComboboxPopup = forwardRef<HTMLDivElement, ComboboxPopup.Props>((props, ref) => {
    const { children, ...componentProps } = props;

    const context = useComboboxContext();
    const { fields, empties, rest } = sortPopupChildren(
        Array.isArray(children) ? children : [children],
    );

    // With a search field inside, Base UI makes the popup a dialog, which needs the same name as the trigger.
    const popupName =
        fields.length > 0
            ? { 'aria-label': context['aria-label'], 'aria-labelledby': context['aria-labelledby'] }
            : undefined;

    return (
        <ComboboxPortalPrimitive>
            <ComboboxPositionerPrimitive>
                <ComboboxPopupPrimitive ref={ref} {...popupName} {...componentProps}>
                    {fields}
                    {empties}
                    <ComboboxListPrimitive>{withCollections(rest)}</ComboboxListPrimitive>
                </ComboboxPopupPrimitive>
            </ComboboxPositionerPrimitive>
        </ComboboxPortalPrimitive>
    );
});
ComboboxPopup.displayName = 'Combobox.Popup';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ItemPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Option in the list that the user can select. Renders a `<div>` element.
 */
export const ComboboxItemPrimitive = forwardRef<HTMLDivElement, ComboboxItemPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseCombobox.Item
                ref={ref}
                className={cn(styles.item, className)}
                {...componentProps}
            />
        );
    },
);
ComboboxItemPrimitive.displayName = 'Combobox.ItemPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.ItemIndicatorPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Check mark shown while the item is selected. Stays mounted while the item is not selected, so the list can reserve its space. Renders a `<span>` element.
 */
export const ComboboxItemIndicatorPrimitive = forwardRef<
    HTMLSpanElement,
    ComboboxItemIndicatorPrimitive.Props
>((props, ref) => {
    const {
        keepMounted = true,
        className,
        children: childrenProp,
        ...componentProps
    } = resolveStyles(props);

    const childrenRender = createRender(childrenProp, <ConfirmOutlineIcon />);
    const children = useRenderElement({
        render: childrenRender,
        props: defaultIconProps(childrenProp),
    });

    return (
        <BaseCombobox.ItemIndicator
            ref={ref}
            keepMounted={keepMounted}
            className={cn(styles.itemIndicator, className)}
            {...componentProps}
        >
            {children}
        </BaseCombobox.ItemIndicator>
    );
});
ComboboxItemIndicatorPrimitive.displayName = 'Combobox.ItemIndicatorPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Item
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Combobox.ItemPrimitive` and `Combobox.ItemIndicatorPrimitive` into a single part, with the check mark before the label. Renders a `<div>` element.
 */
export const ComboboxItem = forwardRef<HTMLDivElement, ComboboxItem.Props>((props, ref) => {
    const { children, ...componentProps } = props;

    return (
        <ComboboxItemPrimitive ref={ref} {...componentProps}>
            <ComboboxItemIndicatorPrimitive />

            {children}
        </ComboboxItemPrimitive>
    );
});
ComboboxItem.displayName = 'Combobox.Item';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Group
 * -----------------------------------------------------------------------------------------------*/

/**
 * Groups related options under a `Combobox.GroupLabel`. Renders a `<div>` element.
 */
export const ComboboxGroup = forwardRef<HTMLDivElement, ComboboxGroup.Props>((props, ref) => {
    const { children, ...componentProps } = resolveStyles(props);

    return (
        <BaseCombobox.Group ref={ref} {...componentProps}>
            {withCollections(Array.isArray(children) ? children : [children])}
        </BaseCombobox.Group>
    );
});
ComboboxGroup.displayName = 'Combobox.Group';

/* -------------------------------------------------------------------------------------------------
 * Combobox.GroupLabel
 * -----------------------------------------------------------------------------------------------*/

/**
 * Label for a group of options, announced to assistive technologies. Renders a `<div>` element.
 */
export const ComboboxGroupLabel = forwardRef<HTMLDivElement, ComboboxGroupLabel.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseCombobox.GroupLabel
                ref={ref}
                className={cn(styles.groupLabel, className)}
                {...componentProps}
            />
        );
    },
);
ComboboxGroupLabel.displayName = 'Combobox.GroupLabel';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Separator
 * -----------------------------------------------------------------------------------------------*/

/**
 * Line that visually separates groups of options. Renders a `<div>` element.
 */
export const ComboboxSeparator = forwardRef<HTMLDivElement, ComboboxSeparator.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseCombobox.Separator
                ref={ref}
                className={cn(styles.separator, className)}
                {...componentProps}
            />
        );
    },
);
ComboboxSeparator.displayName = 'Combobox.Separator';

/* -------------------------------------------------------------------------------------------------
 * Combobox.Empty
 * -----------------------------------------------------------------------------------------------*/

/**
 * Message shown while no option matches the typed text. Requires the `items` prop on `Combobox.Root`. Renders a `<div>` element.
 */
export const ComboboxEmpty = forwardRef<HTMLDivElement, ComboboxEmpty.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseCombobox.Empty ref={ref} className={cn(styles.empty, className)} {...componentProps} />
    );
});
ComboboxEmpty.displayName = 'Combobox.Empty';

/* -----------------------------------------------------------------------------------------------*/

type ComboboxSide = 'top' | 'bottom' | 'left' | 'right';
type ComboboxAlign = 'start' | 'center' | 'end';

type ComboboxVariants = InputGroupVariants;
type ComboboxContext = ComboboxVariants & {
    /** Set by `Combobox.PopupPrimitive` for the parts inside the popup. */
    inPopup?: boolean;
    /** Current input text, mirrored from Base UI by `Combobox.Root`. */
    inputValue: string;
    inputRef: RefObject<HTMLInputElement | null>;
    clearInputText: () => void;
} & Pick<
        ComboboxRoot.Props<unknown>,
        'placeholder' | 'readOnly' | 'aria-label' | 'aria-labelledby'
    > &
    Required<Pick<ComboboxRoot.Props<unknown>, 'side' | 'align'>>;

export interface ComboboxRootProps<Value = unknown>
    extends ComboboxVariants, Omit<BaseCombobox.Root.Props<Value, false>, 'multiple'> {
    /**
     * Text shown in the closed control while nothing is selected: the input of a top-level `Combobox.InputGroup`, or the value of `Combobox.Trigger`. A search input inside `Combobox.Popup` doesn't use it. Give that input its own `placeholder`.
     */
    placeholder?: string;

    /**
     * Side of the input group or trigger the popup opens on. `Combobox.PositionerPrimitive` takes it unless it sets its own `side`.
     */
    side?: ComboboxSide;

    /**
     * How the popup lines up with the input group or trigger along the chosen side. `Combobox.PositionerPrimitive` takes it unless it sets its own `align`.
     */
    align?: ComboboxAlign;

    /**
     * Accessible name for the input or trigger, for use when there is no visible `Field.Label`.
     */
    'aria-label'?: string;

    /**
     * Id of the element that labels the input or trigger, for use when there is no `Field.Label`.
     */
    'aria-labelledby'?: string;

    /**
     * Parts of the combobox, such as `Combobox.InputGroup` and `Combobox.Popup`.
     */
    children?: BaseCombobox.Root.Props<Value, false>['children'];
}

export namespace ComboboxRoot {
    export type State = BaseCombobox.Root.State;
    export type Props<Value = unknown> = ComboboxRootProps<Value>;

    export type Actions = BaseCombobox.Root.Actions;
    export type ChangeEventDetails = BaseCombobox.Root.ChangeEventDetails;
}

export namespace ComboboxInputGroupPrimitive {
    export type State = BaseCombobox.InputGroup.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.InputGroup, State> {
        /**
         * Content shown inside the group, such as `Combobox.InputIconPrimitive`, `Combobox.InputPrimitive`, and `Combobox.ClearPrimitive` or `Combobox.ClearInputPrimitive`.
         */
        children?: BaseCombobox.InputGroup.Props['children'];
    }
}

export namespace ComboboxInputGroup {
    export type State = ComboboxInputGroupPrimitive.State;
    export interface Props extends ComboboxInputGroupPrimitive.Props {
        /**
         * Not rendered: the group always holds the search icon, input, and clear button. Use `Combobox.InputGroupPrimitive` to compose custom content.
         */
        children?: BaseCombobox.InputGroup.Props['children'];

        /**
         * Text shown in the input when it is empty. Defaults to `placeholder` on `Combobox.Root`, except inside `Combobox.Popup`, where there is no default.
         */
        placeholder?: ComboboxInputPrimitive.Props['placeholder'];
    }
}

export namespace ComboboxInputIconPrimitive {
    export type State = {};
    export interface Props extends VaporUIComponentProps<'span', State> {
        /**
         * Icon shown in place of the default search icon.
         */
        children?: ReactNode;
    }
}

export namespace ComboboxInputPrimitive {
    export type State = BaseCombobox.Input.State;
    export type Props = VaporUIComponentProps<typeof BaseCombobox.Input, State>;
}

export namespace ComboboxClearPrimitive {
    export type State = BaseCombobox.Clear.State;
    export interface Props extends Omit<
        VaporUIComponentProps<typeof BaseCombobox.Clear, State>,
        'keepMounted'
    > {
        /**
         * Icon shown in place of the default close icon.
         */
        children?: BaseCombobox.Clear.Props['children'];
    }
}

export namespace ComboboxClearInputPrimitive {
    export type State = BaseCombobox.Clear.State;
    export interface Props extends Omit<
        VaporUIComponentProps<typeof BaseCombobox.Clear, State>,
        'keepMounted'
    > {
        /**
         * Icon shown in place of the default close icon.
         */
        children?: BaseCombobox.Clear.Props['children'];
    }
}

export namespace ComboboxTriggerPrimitive {
    export type State = BaseCombobox.Trigger.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.Trigger, State> {
        /**
         * Content shown inside the trigger, such as `Combobox.ValuePrimitive` and `Combobox.TriggerIconPrimitive`.
         */
        children?: BaseCombobox.Trigger.Props['children'];
    }
}

export namespace ComboboxTrigger {
    export type State = ComboboxTriggerPrimitive.State;
    export interface Props extends ComboboxTriggerPrimitive.Props {
        /**
         * Not rendered: the trigger always shows the selected option and a chevron icon. Use `Combobox.TriggerPrimitive` to compose custom content.
         */
        children?: BaseCombobox.Trigger.Props['children'];
    }
}

export namespace ComboboxValuePrimitive {
    export type State = {};
    export interface Props extends Omit<VaporUIComponentProps<'span', State>, 'children'> {
        /**
         * Content shown in place of the selected option's label. Pass a function to format the selected value.
         */
        children?: BaseCombobox.Value.Props['children'];
    }
}

export namespace ComboboxTriggerIconPrimitive {
    export type State = BaseCombobox.Icon.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.Icon, State> {
        /**
         * Icon shown in place of the default chevron icon.
         */
        children?: ReactNode;
    }
}

export namespace ComboboxPortalPrimitive {
    export type State = BaseCombobox.Portal.State;
    export type Props = VaporUIComponentProps<typeof BaseCombobox.Portal, State>;
}

export namespace ComboboxPositionerPrimitive {
    export type State = BaseCombobox.Positioner.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.Positioner, State> {
        /**
         * Element to position the popup against. Defaults to `Combobox.InputGroup`, or the input when there is no group, while the input is outside the popup, and to `Combobox.Trigger` while the search input is inside `Combobox.Popup`.
         */
        anchor?: BaseCombobox.Positioner.Props['anchor'];
    }
}

export namespace ComboboxPopupPrimitive {
    export type State = BaseCombobox.Popup.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.Popup, State> {
        /**
         * Content shown in the popup, such as `Combobox.InputGroupPrimitive` and `Combobox.ListPrimitive`.
         */
        children?: BaseCombobox.Popup.Props['children'];
    }
}

export namespace ComboboxListPrimitive {
    export type State = BaseCombobox.List.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.List, State> {
        /**
         * Options in the list. Pass a function to render each item of `items` on `Combobox.Root`, or render `Combobox.Item` elements directly.
         */
        children?: BaseCombobox.List.Props['children'];
    }
}

type ComboboxItemRenderer = BaseCombobox.Collection.Props['children'];
type ComboboxChildren = ReactNode | ComboboxItemRenderer | Array<ReactNode | ComboboxItemRenderer>;

export namespace ComboboxPopup {
    export type State = ComboboxPopupPrimitive.State;
    export interface Props extends Omit<ComboboxPopupPrimitive.Props, 'children'> {
        /**
         * Options shown in the list. Pass a function to render each item of `items` on `Combobox.Root` so the list is filtered, or render `Combobox.Item`, `Combobox.Group`, and `Combobox.Separator` elements directly. A direct child `Combobox.InputGroup` is placed first and a direct child `Combobox.Empty` next, both above the list, and may sit beside the function.
         */
        children?: ComboboxChildren;
    }
}

export namespace ComboboxItemPrimitive {
    export type State = BaseCombobox.Item.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.Item, State> {
        /**
         * Content shown inside the option, such as its label and `Combobox.ItemIndicatorPrimitive`.
         */
        children?: BaseCombobox.Item.Props['children'];
    }
}

export namespace ComboboxItemIndicatorPrimitive {
    export type State = BaseCombobox.ItemIndicator.State;
    export interface Props extends VaporUIComponentProps<typeof BaseCombobox.ItemIndicator, State> {
        /**
         * Icon shown in place of the default check icon.
         */
        children?: BaseCombobox.ItemIndicator.Props['children'];
    }
}

export namespace ComboboxItem {
    export type State = ComboboxItemPrimitive.State;
    export interface Props extends ComboboxItemPrimitive.Props {
        /**
         * Label of the option, such as its text or an icon with text. The check mark is added before it.
         */
        children?: BaseCombobox.Item.Props['children'];
    }
}

export namespace ComboboxGroup {
    export type State = BaseCombobox.Group.State;
    export interface Props extends Omit<
        VaporUIComponentProps<typeof BaseCombobox.Group, State>,
        'children'
    > {
        /**
         * Group content, such as `Combobox.GroupLabel` and `Combobox.Item`. With the `items` prop, pass a function to render each item of the group so it is filtered.
         */
        children?: ComboboxChildren;
    }
}

export namespace ComboboxGroupLabel {
    export type State = BaseCombobox.GroupLabel.State;
    export type Props = VaporUIComponentProps<typeof BaseCombobox.GroupLabel, State>;
}

export namespace ComboboxSeparator {
    export type State = BaseCombobox.Separator.State;
    export type Props = VaporUIComponentProps<typeof BaseCombobox.Separator, State>;
}

export namespace ComboboxEmpty {
    export type State = BaseCombobox.Empty.State;
    export type Props = VaporUIComponentProps<typeof BaseCombobox.Empty, State>;
}
