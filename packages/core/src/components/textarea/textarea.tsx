'use client';

import { forwardRef, useCallback, useEffect, useMemo, useRef } from 'react';

import { Field as BaseField } from '@base-ui/react/field';
import { useControlled } from '@base-ui/utils/useControlled';

import { useFieldRequired } from '~/components/field/field';
import { useInputGroup } from '~/components/input-group/input-group';
import { useRenderElement } from '~/hooks/use-render-element';
import { cn } from '~/utils/cn';
import { composeRefs } from '~/utils/compose-refs';
import { createSplitProps } from '~/utils/create-split-props';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';

import type { TextareaVariants } from './textarea.css';
import * as styles from './textarea.css';

/* -------------------------------------------------------------------------------------------------
 * Textarea
 * -----------------------------------------------------------------------------------------------*/

/**
 * Multi-line text field for longer input such as comments or descriptions. Set `autoResize` to grow its height with the content. Renders a `<textarea>` element.
 */
export const Textarea = forwardRef<HTMLElement, Textarea.Props>((props, ref) => {
    const {
        render,
        value: valueProp,
        defaultValue = '',
        onValueChange,
        className,
        ...componentProps
    } = resolveStyles(props);
    const isControlled = valueProp !== undefined;

    const [variantProps, otherProps] = createSplitProps<TextareaVariants>()(componentProps, [
        'invalid',
        'size',
        'autoResize',
    ]);

    const { invalid = false, autoResize } = variantProps;
    const { disabled = false, readOnly = false, required = false, maxLength } = otherProps;

    const [value, setValue] = useControlled({
        controlled: valueProp,
        default: defaultValue,
        name: 'TextArea',
        state: 'value',
    });

    useInputGroup({ value, maxLength });

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    useAutoResize({ ref: textareaRef, value, autoResize });

    const composedRef = composeRefs(textareaRef, ref);

    const handleValueChange = (newValue: string, event: Textarea.ChangeEventDetails) => {
        if (disabled || readOnly) return;

        onValueChange?.(newValue, event);
        setValue(newValue);
    };

    useFieldRequired(required);

    const state: Textarea.State = useMemo(
        () => ({ disabled, readOnly, required, invalid }),
        [disabled, readOnly, required, invalid],
    );

    // BaseField.Control calls a function `render` with its own state, so close over the part state.
    const controlRender =
        typeof render === 'function'
            ? (renderProps: React.ComponentPropsWithRef<'textarea'>) => render(renderProps, state)
            : (render ?? <textarea />);

    return useRenderElement({
        ref: composedRef,
        state,
        render: <BaseField.Control render={controlRender} />,
        props: {
            ...(isControlled ? { value } : { defaultValue }),
            'aria-invalid': invalid,
            onValueChange: handleValueChange,
            className: cn(styles.textarea(variantProps), className),
            ...otherProps,
        },
    });
});
Textarea.displayName = 'Textarea';

/* -----------------------------------------------------------------------------------------------*/

export interface AutoResizeOptions extends Pick<Textarea.Props, 'value' | 'autoResize'> {
    ref: React.RefObject<HTMLTextAreaElement | null>;
}

function useAutoResize({ ref, value, autoResize }: AutoResizeOptions) {
    const adjustHeight = useCallback(() => {
        if (!autoResize) return;

        const element = ref.current;
        if (!element) return;

        // Reset height to auto to get the correct scrollHeight
        element.style.height = 'auto';

        // Set height to scrollHeight to fit content
        element.style.height = `${element.scrollHeight}px`;
    }, [ref, autoResize]);

    useEffect(() => {
        if (!autoResize) return;

        adjustHeight();
    }, [value, adjustHeight, autoResize]);

    return ref;
}

/* -----------------------------------------------------------------------------------------------*/

interface TextareaState {
    [key: string]: unknown;
    /**
     * Whether the component should ignore user interaction.
     */
    disabled: boolean;
    /**
     * Whether the user should be unable to edit the textarea.
     */
    readOnly: boolean;
    /**
     * Whether the user must fill out the textarea before submitting a form.
     */
    required: boolean;
    /**
     * Whether the component is in an error state.
     */
    invalid: boolean;
}

interface TextareaFieldProps
    extends VaporUIComponentProps<'textarea', TextareaState>, TextareaVariants {
    /**
     * Current text in the field. Use when controlled.
     */
    value?: string;
    /**
     * Initial text in the field. Use when uncontrolled.
     */
    defaultValue?: string;
    /**
     * Called when the text changes as the user types, pastes, or deletes. Receives the new text and the change event details. Not called while `disabled` or `readOnly` is set.
     */
    onValueChange?: (value: string, event: Textarea.ChangeEventDetails) => void;
}

export namespace Textarea {
    export type State = TextareaState;
    export type Props = TextareaFieldProps;

    export type ChangeEventDetails = BaseField.Control.ChangeEventDetails;
}
