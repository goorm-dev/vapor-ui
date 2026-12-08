import { act, createRef } from 'react';
import type { ReactElement } from 'react';

import { Radio } from '@base-ui/react/radio';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { RadioGroup } from '.';

const OPTION_1 = 'Option 1';
const OPTION_2 = 'Option 2';

const RadioGroupTest = (props: RadioGroup.Root.Props) => {
    return (
        <RadioGroup.Root {...props}>
            <RadioGroup.Label>
                레이블
                <RadioGroup.RequiredSymbol />
            </RadioGroup.Label>

            <Radio.Root id="option1" value="option1" aria-label={OPTION_1} />
            <label htmlFor="option1">{OPTION_1}</label>

            <Radio.Root id="option2" value="option2" aria-label={OPTION_2} />
            <label htmlFor="option2">{OPTION_2}</label>
        </RadioGroup.Root>
    );
};

describe('RadioGroup', () => {
    const renderInRadioGroup = (node: ReactElement, props: RadioGroup.Root.Props = {}) =>
        render(
            <RadioGroup.Root {...props}>
                {node}
                <Radio.Root value="a" aria-label="Option A" />
            </RadioGroup.Root>,
        );

    describeConformance(
        <RadioGroup.Root aria-label="Choice">
            <Radio.Root value="a" aria-label="Option A" />
        </RadioGroup.Root>,
        () => ({ refInstanceof: HTMLDivElement }),
    );
    describeConformance(<RadioGroup.Label>Choice</RadioGroup.Label>, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => renderInRadioGroup(node),
    }));
    describeConformance(<RadioGroup.RequiredSymbol />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => renderInRadioGroup(node, { required: true, 'aria-label': 'Choice' }),
    }));

    it('should have no a11y violations', async () => {
        const rendered = render(<RadioGroupTest />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });

    it('should invoke onValueChange when an item is clicked', async () => {
        const onValueChange = vi.fn();
        const rendered = render(<RadioGroupTest onValueChange={onValueChange} />);
        const [firstItem] = rendered.getAllByRole('radio');

        await userEvent.click(firstItem);

        expect(onValueChange).toHaveBeenCalledOnce();
        expect(onValueChange).toHaveBeenCalledWith(
            'option1',
            expect.objectContaining({
                reason: expect.any(String),
                event: expect.any(Event),
            }),
        );
    });

    it('should invoke onValueChange when an label is clicked', async () => {
        const onValueChange = vi.fn();
        const rendered = render(<RadioGroupTest onValueChange={onValueChange} />);
        const item = rendered.getByText(OPTION_1);

        await userEvent.click(item);

        expect(onValueChange).toHaveBeenCalledOnce();
        expect(onValueChange).toHaveBeenCalledWith(
            'option1',
            expect.objectContaining({
                reason: expect.any(String),
                event: expect.any(Event),
            }),
        );
    });

    describe('prop: disabled', () => {
        it('should not have aria-disabled attribute when not disabled', () => {
            const rendered = render(<RadioGroupTest />);
            const root = rendered.getByRole('radiogroup');

            expect(root).not.toHaveAttribute('aria-disabled');
            expect(root).not.toHaveAttribute('data-disabled');
        });

        it('should have aria-disabled attribute', () => {
            const rendered = render(<RadioGroupTest disabled />);
            const radioGroup = rendered.getByRole('radiogroup');
            const [firstItem, secondItem] = rendered.getAllByRole('radio');

            expect(radioGroup).toHaveAttribute('aria-disabled', 'true');
            expect(radioGroup).toHaveAttribute('data-disabled');

            expect(firstItem).toHaveAttribute('aria-disabled', 'true');
            expect(firstItem).toHaveAttribute('data-disabled');
            expect(secondItem).toHaveAttribute('aria-disabled', 'true');
            expect(secondItem).toHaveAttribute('data-disabled');
        });

        it('should not invoke onValueChange when an item is clicked', async () => {
            const onValueChange = vi.fn();
            const rendered = render(<RadioGroupTest disabled onValueChange={onValueChange} />);
            const [firstItem] = rendered.getAllByRole('radio');

            await userEvent.click(firstItem);

            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('should not change its state when clicked', async () => {
            const rendered = render(<RadioGroupTest disabled />);
            const [firstItem] = rendered.getAllByRole('radio');

            expect(firstItem).not.toBeChecked();
            expect(firstItem).toHaveAttribute('aria-checked', 'false');

            await userEvent.click(firstItem);

            expect(firstItem).not.toBeChecked();
            expect(firstItem).toHaveAttribute('aria-checked', 'false');
        });
    });

    it('should propagate the name attribute to the input', async () => {
        const name = 'test-radio-group';
        const groupInputRef = createRef<HTMLInputElement>();
        const rendered = render(
            <RadioGroupTest defaultValue={'option1'} name={name} inputRef={groupInputRef} />,
        );

        const [_, radio2] = rendered.getAllByRole('radio');
        const input2 = radio2.nextElementSibling as HTMLInputElement;

        await userEvent.click(radio2);

        expect(groupInputRef.current).toBe(input2);
    });

    it('should include the radio value in the form submission', async ({ skip }) => {
        if (isJSDOM) {
            // FormData is not available in JSDOM
            skip();
        }

        let stringifiedFormData = '';

        const rendered = render(
            <form
                onSubmit={(e) => {
                    e.preventDefault();

                    const formData = new FormData(e.currentTarget);
                    stringifiedFormData = new URLSearchParams(formData as never).toString();
                }}
            >
                <RadioGroup.Root name="radio-group-test">
                    <label htmlFor="a">a</label>
                    <Radio.Root nativeButton render={<button />} id="a" value="a" />

                    <label htmlFor="b">b</label>
                    <Radio.Root nativeButton render={<button />} id="b" value="b" />
                </RadioGroup.Root>

                <button type="submit">Submit</button>
            </form>,
        );

        const radioA = rendered.getByLabelText('a');
        const submitButton = rendered.getByRole('button', { name: 'Submit' });

        await userEvent.click(submitButton);

        expect(stringifiedFormData).toBe('');

        await userEvent.click(radioA);
        await userEvent.click(submitButton);

        expect(stringifiedFormData).toBe('radio-group-test=a');
    });

    it('should change the checked state using the arrow keys', async () => {
        const rendered = render(
            <RadioGroup.Root>
                <Radio.Root nativeButton render={<button />} id="option1" value="option1" />
                <label htmlFor="option1">option1</label>

                <Radio.Root nativeButton render={<button />} id="option2" value="option2" />
                <label htmlFor="option2">option2</label>

                <Radio.Root nativeButton render={<button />} id="option3" value="option3" />
                <label htmlFor="option3"> option3</label>
            </RadioGroup.Root>,
        );
        const [option1, option2, option3] = rendered.getAllByRole('radio');

        act(() => option1.focus());
        await userEvent.keyboard('[Space]');

        expect(option1).toHaveFocus();
        expect(option1).toBeChecked();

        await userEvent.keyboard('[ArrowDown]');
        await userEvent.keyboard('[Space]');

        expect(option2).toHaveFocus();
        expect(option2).toBeChecked();

        await userEvent.keyboard('[ArrowDown]');
        await userEvent.keyboard('[Space]');

        expect(option3).toHaveFocus();
        expect(option3).toBeChecked();

        await userEvent.keyboard('[ArrowUp]');
        await userEvent.keyboard('[Space]');
    });

    it('should not include disabled items during keyboard navigation', async () => {
        const rendered = render(
            <RadioGroup.Root>
                <Radio.Root nativeButton render={<button />} id="option1" value="option1" />
                <label htmlFor="option1">option1</label>

                <Radio.Root
                    nativeButton
                    render={<button />}
                    id="option2"
                    value="option2"
                    disabled
                />
                <label htmlFor="option2">option2</label>

                <Radio.Root nativeButton render={<button />} id="option3" value="option3" />
                <label htmlFor="option3">option3</label>
            </RadioGroup.Root>,
        );
        const [option1, _option2, option3] = rendered.getAllByRole('radio');

        act(() => option1.focus());
        await userEvent.keyboard('[Space]');

        expect(option1).toHaveFocus();
        expect(option1).toBeChecked();

        await userEvent.keyboard('[ArrowDown]');
        await userEvent.keyboard('[Space]');

        expect(option3).toHaveFocus();
        expect(option3).toBeChecked();

        await userEvent.keyboard('[ArrowUp]');
        await userEvent.keyboard('[Space]');

        expect(option1).toHaveFocus();
        expect(option1).toBeChecked();
    });

    it('should automatically select radio upon navigation', async () => {
        const rendered = render(<RadioGroupTest />);
        const [firstItem, secondItem] = rendered.getAllByRole('radio');

        act(() => firstItem.focus());

        expect(firstItem).toHaveFocus();
        expect(firstItem).not.toBeChecked();
        expect(secondItem).not.toBeChecked();

        await userEvent.keyboard('[ArrowDown]');

        expect(secondItem).toHaveFocus();
        expect(firstItem).not.toBeChecked();
        expect(secondItem).toBeChecked();
    });

    it('sets tabIndex=0 to the correct element when focused', async () => {
        const rendered = render(
            <RadioGroup.Root defaultValue="b">
                <Radio.Root value="a" />
                <Radio.Root value="b" />
            </RadioGroup.Root>,
        );

        const [radioA, radioB] = rendered.getAllByRole('radio');

        await userEvent.tab();

        expect(radioA).toHaveAttribute('tabindex', '-1');
        expect(radioB).toHaveAttribute('tabindex', '0');
    });

    describe('RequiredSymbol', () => {
        const LABEL_TEXT = 'Favorite option';

        const RequiredSymbolTest = (props: RadioGroup.Root.Props) => (
            <RadioGroup.Root {...props}>
                <RadioGroup.Label>
                    {LABEL_TEXT}
                    <RadioGroup.RequiredSymbol />
                </RadioGroup.Label>
                <Radio.Root id="option1" value="option1" aria-label={OPTION_1} />
                <label htmlFor="option1">{OPTION_1}</label>
            </RadioGroup.Root>
        );

        it('should not render when `required` is not set on the Root', () => {
            const rendered = render(<RequiredSymbolTest />);
            const label = rendered.getByText(LABEL_TEXT);

            expect(label.textContent).toBe(LABEL_TEXT);
            expect(rendered.queryByText('*')).not.toBeInTheDocument();
        });

        it('should not render when `required={false}` on the Root', () => {
            const rendered = render(<RequiredSymbolTest required={false} />);

            expect(rendered.queryByText('*')).not.toBeInTheDocument();
        });

        it('should render with `*` as default content when `required` on the Root', () => {
            const rendered = render(<RequiredSymbolTest required />);
            const symbol = rendered.getByText('*');

            expect(symbol).toBeInTheDocument();
            expect(symbol.tagName).toBe('SPAN');
        });

        it('should render custom children instead of the default `*`', () => {
            const CUSTOM_SYMBOL = '(required)';
            const rendered = render(
                <RadioGroup.Root required>
                    <RadioGroup.Label>
                        {LABEL_TEXT}
                        <RadioGroup.RequiredSymbol>{CUSTOM_SYMBOL}</RadioGroup.RequiredSymbol>
                    </RadioGroup.Label>
                </RadioGroup.Root>,
            );
            const symbol = rendered.getByText(CUSTOM_SYMBOL);

            expect(symbol).toBeInTheDocument();
            expect(rendered.queryByText('*')).not.toBeInTheDocument();
        });

        it('should merge user-supplied `className` with the component class', () => {
            const CUSTOM_CLASS = 'custom-required-symbol';
            const rendered = render(
                <RadioGroup.Root required>
                    <RadioGroup.Label>
                        {LABEL_TEXT}
                        <RadioGroup.RequiredSymbol className={CUSTOM_CLASS} />
                    </RadioGroup.Label>
                </RadioGroup.Root>,
            );
            const symbol = rendered.getByText('*');

            expect(symbol).toHaveClass(CUSTOM_CLASS);
            expect(symbol.className).not.toBe(CUSTOM_CLASS);
        });

        it('should forward the ref to the rendered element', () => {
            const ref = createRef<HTMLSpanElement>();
            render(
                <RadioGroup.Root required>
                    <RadioGroup.Label>
                        {LABEL_TEXT}
                        <RadioGroup.RequiredSymbol ref={ref} />
                    </RadioGroup.Label>
                </RadioGroup.Root>,
            );

            expect(ref.current).toBeInstanceOf(HTMLSpanElement);
            expect(ref.current?.textContent).toBe('*');
        });

        it('should render with a custom element via the `render` prop', () => {
            const rendered = render(
                <RadioGroup.Root required>
                    <RadioGroup.Label>
                        {LABEL_TEXT}
                        <RadioGroup.RequiredSymbol render={<em data-testid="required" />} />
                    </RadioGroup.Label>
                </RadioGroup.Root>,
            );
            const symbol = rendered.getByTestId('required');

            expect(symbol.tagName).toBe('EM');
            expect(symbol.textContent).toBe('*');
        });
    });
});

const isJSDOM = /jsdom/.test(window.navigator.userAgent);
