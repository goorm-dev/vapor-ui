import { useState } from 'react';

import type { RenderResult } from '@testing-library/react';
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Checkbox } from '.';

describe('Checkbox', () => {
    describeConformance(<Checkbox.Root aria-label="Accept terms" />, () => ({
        refInstanceof: HTMLSpanElement,
    }));
    describeConformance(<Checkbox.IndicatorPrimitive />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => render(<Checkbox.Root aria-label="Accept terms">{node}</Checkbox.Root>),
    }));

    afterEach(cleanup);

    describe('given a default Checkbox', () => {
        let rendered: RenderResult;
        let checkbox: HTMLElement;

        beforeEach(() => {
            rendered = render(<CheckboxTest />);
            checkbox = rendered.getByRole('checkbox') as HTMLElement;
        });

        it('should have no a11y violations', async () => {
            const result = await axe(rendered.container);

            expect(result).toHaveNoViolations();
        });

        it('should associate the label with the input field', async () => {
            const label = rendered.getByText(LABEL_TEXT);

            await userEvent.click(label);

            expect(checkbox).toHaveFocus();
        });

        it('should toggle checked state when clicked', async () => {
            let icon;

            expect(checkbox).not.toBeChecked();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).toBeChecked();
            expect(icon).toBeInTheDocument();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).not.toBeChecked();
        });

        it('should toggle checked state when label is clicked', async () => {
            const label = rendered.getByText(LABEL_TEXT);
            expect(checkbox).not.toBeChecked();

            await userEvent.click(label);
            expect(checkbox).toBeChecked();

            await userEvent.click(label);
            expect(checkbox).not.toBeChecked();
        });
    });

    describe('ARIA attributes', () => {
        it('should have the `role` attribute set to "checkbox"', () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('role', 'checkbox');
        });

        it('should have the `aria-checked` attribute', async () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-checked', 'false');

            await userEvent.click(checkbox);
            expect(checkbox).toHaveAttribute('aria-checked', 'true');
        });
    });

    describe('given a uncontrolled Checkbox', () => {
        const onCheckedChange = vi.fn();
        let rendered: RenderResult;
        let checkbox: HTMLElement;

        beforeEach(() => {
            rendered = render(<CheckboxTest defaultChecked onCheckedChange={onCheckedChange} />);
            checkbox = rendered.getByRole('checkbox') as HTMLElement;
        });

        it('should have no a11y violations', async () => {
            const result = await axe(rendered.container);

            expect(result).toHaveNoViolations();
        });

        it('should toggle checked state when clicked', async () => {
            let icon;

            expect(checkbox).toBeChecked();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).not.toBeChecked();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).toBeChecked();
            expect(icon).toBeInTheDocument();
        });

        it('should invoke onCheckedChange when the checkbox is clicked', async () => {
            await userEvent.click(checkbox);
            expect(onCheckedChange).toHaveBeenCalled();
        });
    });

    describe('given a controlled Checkbox', () => {
        const onCheckedChange = vi.fn();
        let rendered: RenderResult;
        let checkbox: HTMLElement;

        beforeEach(() => {
            rendered = render(<ControlledCheckboxTest onCheckedChange={onCheckedChange} />);
            checkbox = rendered.getByRole('checkbox');
        });

        it('should have no a11y violations', async () => {
            const result = await axe(rendered.container);

            expect(result).toHaveNoViolations();
        });

        it('should toggle checked state when clicked', async () => {
            let icon;

            expect(checkbox).not.toBeChecked();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).toBeChecked();
            expect(icon).toBeInTheDocument();

            await userEvent.click(checkbox);
            icon = checkbox.querySelector('svg');
            expect(checkbox).not.toBeChecked();
        });

        it('should invoke onCheckedChange when the checkbox is clicked', async () => {
            await userEvent.click(checkbox);
            expect(onCheckedChange).toHaveBeenCalled();
        });

        it('should not toggle checked state when blocker is active', async () => {
            expect(checkbox).not.toBeChecked();

            const blockerButton = rendered.getByText('Blocker Controller');

            await userEvent.click(blockerButton);
            await userEvent.click(checkbox);
            expect(onCheckedChange).toHaveBeenCalled();
            expect(checkbox).not.toBeChecked();

            await userEvent.click(blockerButton);
            await userEvent.click(checkbox);
            expect(onCheckedChange).toHaveBeenCalled();
            expect(checkbox).toBeChecked();
        });
    });

    describe('prop: invalid', () => {
        it('should have the `aria-invalid` attribute', async () => {
            const rendered = render(<CheckboxTest invalid />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-invalid', 'true');
        });

        it('should not have the `aria-invalid` attribute when `invalid` is not set', async () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).not.toHaveAttribute('aria-invalid');
        });

        it('should propagate the invalid state to the indicator', async () => {
            const rendered = render(
                <Checkbox.Root id="checkbox" aria-label={LABEL_TEXT} invalid>
                    <Checkbox.IndicatorPrimitive data-testid="indicator" />
                </Checkbox.Root>,
            );
            const indicator = rendered.getByTestId('indicator');

            expect(indicator).toHaveAttribute('data-invalid');
        });
    });

    describe('prop: indeterminate', () => {
        it('should set the `aria-checked` attribute as "mixed"', async () => {
            const rendered = render(<CheckboxTest indeterminate />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
        });

        it('should not change its state when clicked', async () => {
            const rendered = render(<CheckboxTest indeterminate />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-checked', 'mixed');

            await userEvent.click(checkbox);

            expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
        });

        it('should not have the aria attribute when `indeterminate` is not set', async () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).not.toHaveAttribute('aria-checked', 'mixed');
        });

        it('should not be overridden by `checked` prop', async () => {
            const rendered = render(<CheckboxTest indeterminate checked />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
        });

        it('should propagate the indeterminate state to the indicator', async () => {
            const rendered = render(
                <Checkbox.Root id="checkbox" aria-label={LABEL_TEXT} indeterminate>
                    <Checkbox.IndicatorPrimitive data-testid="indicator" />
                </Checkbox.Root>,
            );
            const indicator = rendered.getByTestId('indicator');

            expect(indicator).toHaveAttribute('data-indeterminate');
        });
    });

    describe('prop: disabled', () => {
        it('should have the `aria-disabled` attribute', async () => {
            const rendered = render(<CheckboxTest disabled />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-disabled', 'true');
        });

        it('should not have the `aria-disabled` attribute when `disabled` is not set', async () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).not.toHaveAttribute('aria-disabled');
        });

        it('should not change its state when clicked', async () => {
            const onCheckedChange = vi.fn();
            const rendered = render(<CheckboxTest disabled onCheckedChange={onCheckedChange} />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-disabled', 'true');

            await userEvent.click(checkbox);
            expect(onCheckedChange).not.toHaveBeenCalled();
            expect(checkbox).not.toBeChecked();
        });

        it('should propagate the disabled state to the indicator', async () => {
            const rendered = render(
                <Checkbox.Root id="checkbox" aria-label={LABEL_TEXT} disabled>
                    <Checkbox.IndicatorPrimitive data-testid="indicator" />
                </Checkbox.Root>,
            );
            const indicator = rendered.getByTestId('indicator');

            expect(indicator).toHaveAttribute('data-disabled');
        });
    });

    describe('prop: readOnly', () => {
        it('should have the `aria-readonly` attribute', async () => {
            const rendered = render(<CheckboxTest readOnly />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-readonly', 'true');
        });

        it('should not have the `aria-readonly` attribute when `readOnly` is not set', async () => {
            const rendered = render(<CheckboxTest />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).not.toHaveAttribute('aria-readonly');
        });

        it('should not change its state when clicked', async () => {
            const onCheckedChange = vi.fn();
            const rendered = render(<CheckboxTest readOnly onCheckedChange={onCheckedChange} />);
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveAttribute('aria-readonly', 'true');

            await userEvent.click(checkbox);
            expect(onCheckedChange).not.toHaveBeenCalled();
            expect(checkbox).not.toBeChecked();
        });

        it('should move focus when pressed tab', async () => {
            const rendered = render(
                <>
                    <CheckboxTest readOnly />
                    <button>Next Focusable</button>
                </>,
            );
            const checkbox = rendered.getByRole('checkbox');
            const nextButton = rendered.getByText('Next Focusable');

            expect(checkbox).toHaveAttribute('aria-readonly', 'true');

            await userEvent.tab();
            expect(checkbox).toHaveFocus();

            await userEvent.tab();
            expect(nextButton).toHaveFocus();
        });

        it('should propagate the readOnly state to the indicator', async () => {
            const rendered = render(
                <Checkbox.Root id="checkbox" aria-label={LABEL_TEXT} readOnly>
                    <Checkbox.IndicatorPrimitive data-testid="indicator" />
                </Checkbox.Root>,
            );
            const indicator = rendered.getByTestId('indicator');

            expect(indicator).toHaveAttribute('data-readonly');
        });
    });

    describe('stateful callbacks', () => {
        it('should resolve `className` with Base UI state and `invalid`', async () => {
            const rendered = render(
                <CheckboxTest
                    invalid
                    className={(state) =>
                        [state.checked && 'is-checked', state.invalid && 'is-invalid']
                            .filter(Boolean)
                            .join(' ')
                    }
                />,
            );
            const checkbox = rendered.getByRole('checkbox');

            expect(checkbox).toHaveClass('is-invalid');
            expect(checkbox).not.toHaveClass('is-checked');

            await userEvent.click(checkbox);

            expect(checkbox).toHaveClass('is-checked');
        });

        it('should resolve `style` with Base UI state', () => {
            const rendered = render(
                <CheckboxTest
                    defaultChecked
                    disabled
                    style={(state) => ({
                        opacity: state.checked && state.disabled ? 0.5 : 1,
                    })}
                />,
            );

            expect(rendered.getByRole('checkbox')).toHaveStyle({ opacity: '0.5' });
        });

        it('should pass Base UI state and `invalid` to the `render` callback', () => {
            const rendered = render(
                <CheckboxTest
                    defaultChecked
                    invalid
                    render={(props, state) => (
                        <span
                            {...props}
                            data-testid="custom"
                            data-state={`${state.checked}-${state.invalid}`}
                        />
                    )}
                />,
            );

            expect(rendered.getByTestId('custom')).toHaveAttribute('data-state', 'true-true');
        });

        it('should keep the `data-invalid` attribute', () => {
            const rendered = render(<CheckboxTest invalid />);

            expect(rendered.getByRole('checkbox')).toHaveAttribute('data-invalid');
        });
    });
});

const LABEL_TEXT = 'Checkbox Label';

const CheckboxTest = (props: Checkbox.Root.Props) => (
    <>
        <Checkbox.Root id="checkbox" aria-label={LABEL_TEXT} {...props} />
        <label htmlFor="checkbox">{LABEL_TEXT}</label>
    </>
);

const ControlledCheckboxTest = (props: Checkbox.Root.Props) => {
    const [checkbox, setCheckbox] = useState<boolean>(false);
    const [blocker, setBlocker] = useState<boolean>(false);

    const handleCheckedChange = (checked: boolean, event: Checkbox.Root.ChangeEventDetails) => {
        props.onCheckedChange?.(checked, event);

        if (blocker) return;
        setCheckbox(checked);
    };

    return (
        <div>
            <Checkbox.Root
                id="checkbox"
                aria-label={LABEL_TEXT}
                checked={checkbox}
                onCheckedChange={handleCheckedChange}
            />
            <label htmlFor="checkbox">{LABEL_TEXT}</label>

            <button onClick={() => setBlocker((prev) => !prev)}>Blocker Controller</button>
        </div>
    );
};
