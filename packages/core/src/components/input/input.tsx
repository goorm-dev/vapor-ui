'use client';

import { forwardRef } from 'react';

import { Input as BaseInput } from '@base-ui/react/input';

import { useFieldRequired } from '~/components/field/field';
import { cn } from '~/utils/cn';
import { createSplitProps } from '~/utils/create-split-props';
import { createDataAttributes } from '~/utils/data-attributes';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';

import type { RootVariants } from './input.css';
import * as styles from './input.css';

/* -------------------------------------------------------------------------------------------------
 * Input
 * -----------------------------------------------------------------------------------------------*/

/**
 * Styled single-line `<input>` that follows the native value contract. Supports text types and `type="file"`. Renders an `<input>` element.
 */
export const Input = forwardRef<HTMLElement, Input.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    const [variantProps, otherProps] = createSplitProps<InputVariants>()(componentProps, [
        'size',
        'invalid',
    ]);

    const { invalid, size } = variantProps;
    const { disabled, readOnly, required } = otherProps;

    useFieldRequired(required);

    const dataAttrs = createDataAttributes({ disabled, readOnly, required, invalid });

    return (
        <BaseInput
            ref={ref}
            aria-invalid={invalid}
            className={cn(styles.root({ invalid, size }), className)}
            {...dataAttrs}
            {...otherProps}
        />
    );
});
Input.displayName = 'Input';

/* -----------------------------------------------------------------------------------------------*/

type InputVariants = RootVariants;

interface InputProps
    extends Omit<VaporUIComponentProps<typeof BaseInput, Input.State>, 'size'>, InputVariants {
    /**
     * Kind of input. Read selected files from `event.target.files` in `onChange` when `'file'`.
     * @default 'text'
     */
    type?: 'text' | 'email' | 'password' | 'url' | 'tel' | 'search' | 'file';
}

export namespace Input {
    export type State = BaseInput.State;
    export type Props = InputProps;
    export type ChangeEventDetails = BaseInput.ChangeEventDetails;
}
