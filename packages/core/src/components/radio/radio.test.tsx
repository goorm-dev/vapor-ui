import { createRef } from 'react';

import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Radio } from '.';
import { RadioGroup } from '../radio-group';

describe('<Radio.Root />', () => {
    describeConformance(<Radio.Root value="a" aria-label="Option A" />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => render(<RadioGroup.Root aria-label="Options">{node}</RadioGroup.Root>),
    }));
    describeConformance(<Radio.IndicatorPrimitive />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) =>
            render(
                <RadioGroup.Root aria-label="Options">
                    <Radio.Root value="a" aria-label="Option A">
                        {node}
                    </Radio.Root>
                </RadioGroup.Root>,
            ),
    }));

    it('does not forward `value` prop', async () => {
        const rendered = render(
            <RadioGroup.Root value="test">
                <Radio.Root value="" />
            </RadioGroup.Root>,
        );

        const root = rendered.getByRole('radio');

        expect(root).not.toHaveAttribute('value');
    });

    it('allows `null` value', async () => {
        const groupInputRef = createRef<HTMLInputElement>();
        const rendered = render(
            <RadioGroup.Root inputRef={groupInputRef}>
                <Radio.Root value={null} data-testid="radio-null" />
                <Radio.Root value="a" data-testid="radio-a" />
            </RadioGroup.Root>,
        );

        const radioNull = rendered.getByTestId('radio-null');
        const radioA = rendered.getByTestId('radio-a');
        const inputNull = radioNull.nextElementSibling as HTMLInputElement;
        const inputA = radioA.nextElementSibling as HTMLInputElement;

        await userEvent.click(radioNull);
        expect(radioNull).toBeChecked();
        expect(groupInputRef.current).toBe(inputNull);

        await userEvent.click(radioA);
        expect(radioNull).not.toBeChecked();
        expect(groupInputRef.current).toBe(inputA);
    });
});
