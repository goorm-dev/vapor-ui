'use client';

import { forwardRef, useRef } from 'react';

import { useControlled } from '@base-ui/utils/useControlled';

import { Input } from '~/components/input';
import { useInputGroup } from '~/components/input-group';

/* -------------------------------------------------------------------------------------------------
 * TextInput
 * -----------------------------------------------------------------------------------------------*/

/**
 * Single-line text field for short input such as a name, email address, or password. Renders an `<input>` element.
 */
export const TextInput = forwardRef<HTMLElement, TextInput.Props>((props, ref) => {
    const { value: valueProp, onValueChange, defaultValue = '', ...otherProps } = props;
    const { maxLength } = otherProps;

    const handleChange = (value: string, event: TextInput.ChangeEventDetails) => {
        setValue(value);
        onValueChange?.(value, event);
    };

    const { current: isControlled } = useRef(valueProp !== undefined);

    const [value, setValue] = useControlled({
        controlled: valueProp,
        default: defaultValue,
        name: 'TextInput',
        state: 'value',
    });

    useInputGroup({ value, maxLength });

    return (
        <Input
            ref={ref}
            {...(isControlled ? { value } : { defaultValue })}
            onValueChange={handleChange}
            {...otherProps}
        />
    );
});
TextInput.displayName = 'TextInput';

/* -----------------------------------------------------------------------------------------------*/

interface TextInputProps extends Omit<
    Input.Props,
    'type' | 'value' | 'defaultValue' | 'onValueChange'
> {
    /**
     * Kind of text the field accepts, such as an email address, password, or URL.
     * @default 'text'
     */
    type?: 'text' | 'email' | 'password' | 'url' | 'tel' | 'search';
    /**
     * Current text in the field. Use when controlled.
     */
    value?: string;
    /**
     * Initial text in the field. Use when uncontrolled.
     */
    defaultValue?: string;
    /**
     * Called when the text changes as the user types, pastes, or deletes. Receives the new text and the change event details.
     */
    onValueChange?: (value: string, event: TextInput.ChangeEventDetails) => void;
}

export namespace TextInput {
    export type State = Input.State;
    export type Props = TextInputProps;
    export type ChangeEventDetails = Input.ChangeEventDetails;
}
