import type { ReactNode } from 'react';

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { warn } from '~/utils/warn';

import { Combobox } from '.';
import { Field } from '../field';
import { Form } from '../form';

// warn() dedupes per module, so spy on it to keep the popup name warning tests order-independent
vi.mock('~/utils/warn', () => ({ warn: vi.fn() }));

const fruits = ['Apple', 'Banana', 'Cherry', 'Durian'];

const renderItem = (fruit: string) => (
    <Combobox.Item key={fruit} value={fruit}>
        {fruit}
    </Combobox.Item>
);

const TestCombobox = ({
    children = renderItem,
    ...props
}: Partial<Omit<Combobox.Root.Props<string>, 'children'>> & {
    children?: Combobox.Popup.Props['children'];
}) => (
    <Combobox.Root items={fruits} placeholder="Pick a fruit" aria-label="Fruit" {...props}>
        <Combobox.InputGroup data-testid="group" />
        <Combobox.Popup data-testid="popup">{children}</Combobox.Popup>
    </Combobox.Root>
);

const TriggerCombobox = (props: Partial<Omit<Combobox.Root.Props<string>, 'children'>>) => (
    <Combobox.Root items={fruits} placeholder="Select a fruit" aria-label="Fruit" {...props}>
        <Combobox.Trigger data-testid="trigger" />
        <Combobox.Popup data-testid="popup">
            <Combobox.InputGroup placeholder="Search fruits" />
            <Combobox.Empty>No results</Combobox.Empty>
            {renderItem}
        </Combobox.Popup>
    </Combobox.Root>
);

const optionNames = () => screen.getAllByRole('option').map((option) => option.textContent);

// The popup is portaled out of `container`, so it is scanned on its own. Base UI's focus guards
// are aria-hidden spans with tabIndex 0 by design, so they are skipped.
const expectNoA11yViolations = async (container: Element) => {
    const parts = [...container.children].filter(
        (element) => !element.hasAttribute('data-base-ui-focus-guard'),
    );

    for (const element of parts) {
        expect(await axe(element, { rules: { region: { enabled: false } } })).toHaveNoViolations();
    }
};

describe('Combobox', () => {
    afterEach(cleanup);

    describe('accessibility', () => {
        it('has no violations when labelled by Field.Label', async () => {
            const { container } = render(
                <Field.Root name="fruit">
                    <Field.Label>Fruit</Field.Label>
                    <Combobox.Root items={fruits} placeholder="Pick a fruit">
                        <Combobox.InputGroup />
                        <Combobox.Popup>
                            {(fruit: string) => (
                                <Combobox.Item key={fruit} value={fruit}>
                                    {fruit}
                                </Combobox.Item>
                            )}
                        </Combobox.Popup>
                    </Combobox.Root>
                </Field.Root>,
            );

            expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeInTheDocument();
            await expectNoA11yViolations(container);
        });

        it('has no violations when labelled by aria-label, with the popup open', async () => {
            const { container } = render(<TestCombobox defaultOpen />);

            expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeInTheDocument();
            await expectNoA11yViolations(container);
            expect(
                await axe(screen.getByTestId('popup'), { rules: { region: { enabled: false } } }),
            ).toHaveNoViolations();
        });

        it('names the input by aria-labelledby', () => {
            render(
                <>
                    <span id="label">Produce</span>
                    <TestCombobox aria-label={undefined} aria-labelledby="label" />
                </>,
            );

            expect(screen.getByRole('combobox', { name: 'Produce' })).toBeInTheDocument();
        });
    });

    describe('filtering and selection', () => {
        it('shows the placeholder while nothing is typed', () => {
            render(<TestCombobox />);

            expect(screen.getByPlaceholderText('Pick a fruit')).toBeInTheDocument();
        });

        it('filters the options by the typed text', async () => {
            render(<TestCombobox />);

            await userEvent.type(screen.getByRole('combobox'), 'an');

            expect(optionNames()).toEqual(['Banana', 'Durian']);
        });

        it('sets the value and the input text when an option is clicked', async () => {
            const onValueChange = vi.fn();
            render(<TestCombobox onValueChange={onValueChange} />);

            await userEvent.click(screen.getByRole('combobox'));
            await userEvent.click(screen.getByRole('option', { name: 'Cherry' }));

            expect(onValueChange).toHaveBeenLastCalledWith('Cherry', expect.anything());
            expect(screen.getByRole('combobox')).toHaveValue('Cherry');
            await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
        });

        it('shows Empty only when no option matches', async () => {
            render(
                <TestCombobox>
                    <Combobox.Empty>No results</Combobox.Empty>
                    {renderItem}
                </TestCombobox>,
            );
            const input = screen.getByRole('combobox');

            await userEvent.type(input, 'ch');
            expect(optionNames()).toEqual(['Cherry']);
            expect(screen.queryByText('No results')).not.toBeInTheDocument();

            await userEvent.type(input, 'zz');
            expect(screen.getByText('No results')).toBeInTheDocument();
            expect(screen.queryAllByRole('option')).toHaveLength(0);
        });
    });

    describe('empty', () => {
        it('renders no text while options match, and the message once none do', async () => {
            render(
                <TestCombobox>
                    <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
                    {renderItem}
                </TestCombobox>,
            );
            const input = screen.getByRole('combobox');

            await userEvent.click(input);
            expect(screen.getByTestId('empty')).toBeEmptyDOMElement();

            await userEvent.type(input, 'zz');
            expect(screen.getByTestId('empty')).toHaveTextContent('No results');
        });
    });

    describe('groups', () => {
        const groups = [
            { value: 'Fruit', items: ['Apple', 'Banana'] },
            { value: 'Vegetable', items: ['Carrot', 'Daikon'] },
        ];

        it('filters the options inside each group', async () => {
            render(
                <Combobox.Root items={groups} aria-label="Produce">
                    <Combobox.InputGroup />
                    <Combobox.Popup>
                        {(group: (typeof groups)[number]) => (
                            <Combobox.Group key={group.value} items={group.items}>
                                <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                                {renderItem}
                            </Combobox.Group>
                        )}
                    </Combobox.Popup>
                </Combobox.Root>,
            );

            await userEvent.type(screen.getByRole('combobox'), 'a');

            expect(optionNames()).toEqual(['Apple', 'Banana', 'Carrot', 'Daikon']);

            await userEvent.type(screen.getByRole('combobox'), 'r');

            expect(optionNames()).toEqual(['Carrot']);
            expect(screen.getByText('Vegetable')).toBeInTheDocument();
            expect(screen.queryByText('Fruit')).not.toBeInTheDocument();
        });
    });

    describe('clear', () => {
        it('clears the selected value and hides itself', async () => {
            const onValueChange = vi.fn();
            render(<TestCombobox defaultValue="Banana" onValueChange={onValueChange} />);

            expect(screen.getByRole('combobox')).toHaveValue('Banana');

            await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

            expect(onValueChange).toHaveBeenLastCalledWith(
                null,
                expect.objectContaining({ reason: 'clear-press' }),
            );
            expect(screen.getByRole('combobox')).toHaveValue('');
            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('is not rendered while read-only, even with a selected value', () => {
            render(<TestCombobox readOnly defaultValue="Banana" />);

            expect(screen.getByRole('combobox')).toHaveValue('Banana');
            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('is not rendered while nothing is selected and the input is empty', () => {
            render(<TestCombobox />);

            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('appears after typing with no selection and empties the input', async () => {
            render(<TestCombobox />);

            await userEvent.type(screen.getByRole('combobox'), 'ch');
            await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

            expect(screen.getByRole('combobox')).toHaveValue('');
            expect(screen.getByRole('combobox')).toHaveFocus();
            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('Clear search at the top level clears only the text and keeps the selection', async () => {
            const onValueChange = vi.fn();
            render(
                <Combobox.Root
                    items={fruits}
                    defaultValue="Banana"
                    onValueChange={onValueChange}
                    aria-label="Fruit"
                >
                    <Combobox.InputGroupPrimitive>
                        <Combobox.InputPrimitive />
                        <Combobox.ClearInputPrimitive />
                    </Combobox.InputGroupPrimitive>
                    <Combobox.Popup>{renderItem}</Combobox.Popup>
                </Combobox.Root>,
            );

            await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

            expect(screen.getByRole('combobox')).toHaveValue('');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(screen.getByRole('combobox')).toHaveFocus();

            await userEvent.click(screen.getByRole('combobox'));
            expect(screen.getByRole('option', { name: 'Banana' })).toHaveAttribute(
                'aria-selected',
                'true',
            );
        });

        it('does not report the input-clear close to onOpenChange when the popup stays open', async () => {
            const onOpenChange = vi.fn();
            render(
                <Combobox.Root
                    items={fruits}
                    defaultValue="Banana"
                    openOnInputClick={false}
                    defaultOpen
                    onOpenChange={onOpenChange}
                    aria-label="Fruit"
                >
                    <Combobox.InputGroupPrimitive>
                        <Combobox.InputPrimitive />
                        <Combobox.ClearInputPrimitive />
                    </Combobox.InputGroupPrimitive>
                    <Combobox.Popup>{renderItem}</Combobox.Popup>
                </Combobox.Root>,
            );

            // Base UI marks the button aria-hidden while the popup is open.
            await userEvent.click(
                document.querySelector<HTMLButtonElement>('button[aria-label="Clear search"]')!,
            );

            expect(screen.getByRole('combobox')).toHaveValue('');
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('Clear with text and no selection empties the input without calling onValueChange', async () => {
            const onValueChange = vi.fn();
            render(<TestCombobox onValueChange={onValueChange} />);

            await userEvent.type(screen.getByRole('combobox'), 'ch');
            await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

            expect(screen.getByRole('combobox')).toHaveValue('');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it.each([
            [
                'Root',
                (c: ReactNode) => (
                    <Combobox.Root items={fruits} disabled defaultValue="Banana" aria-label="Fruit">
                        {c}
                    </Combobox.Root>
                ),
            ],
            [
                'Field',
                (c: ReactNode) => (
                    <Field.Root disabled>
                        <Combobox.Root items={fruits} defaultValue="Banana" aria-label="Fruit">
                            {c}
                        </Combobox.Root>
                    </Field.Root>
                ),
            ],
        ])('renders Clear search disabled when %s is disabled', (_, wrap) => {
            render(
                wrap(
                    <Combobox.InputGroupPrimitive>
                        <Combobox.InputPrimitive />
                        <Combobox.ClearInputPrimitive />
                    </Combobox.InputGroupPrimitive>,
                ),
            );

            expect(screen.getByRole('button', { name: 'Clear search' })).toBeDisabled();
        });

        it('renders neither clear part while read-only, even with text and a value', async () => {
            render(
                <Combobox.Root items={fruits} readOnly defaultValue="Banana" aria-label="Fruit">
                    <Combobox.InputGroupPrimitive>
                        <Combobox.InputPrimitive />
                        <Combobox.ClearPrimitive />
                        <Combobox.ClearInputPrimitive />
                    </Combobox.InputGroupPrimitive>
                </Combobox.Root>,
            );

            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
        });
    });

    describe('input group', () => {
        it('has a leading icon and no trigger button', () => {
            render(<TestCombobox />);

            const icon = screen.getByTestId('group').firstElementChild;
            expect(icon).toHaveAttribute('aria-hidden', 'true');
            expect(icon?.querySelector('svg')).toBeInTheDocument();
            expect(screen.queryAllByRole('button')).toHaveLength(0);
        });

        it('opens the popup when the input is clicked', async () => {
            render(<TestCombobox />);

            await userEvent.click(screen.getByRole('combobox'));

            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });
    });

    describe('field trigger', () => {
        it('shows the placeholder, then the label of the chosen option', async () => {
            render(<TriggerCombobox />);
            const trigger = screen.getByTestId('trigger');

            expect(trigger).toHaveTextContent('Select a fruit');
            expect(trigger).toHaveAttribute('data-placeholder');

            await userEvent.click(trigger);
            await userEvent.click(screen.getByRole('option', { name: 'Cherry' }));

            await waitFor(() => expect(trigger).toHaveTextContent('Cherry'));
            expect(trigger).not.toHaveAttribute('data-placeholder');
        });

        it('is named by the aria-label of Root', () => {
            render(<TriggerCombobox />);

            expect(screen.getByRole('combobox', { name: 'Fruit' })).toBe(
                screen.getByTestId('trigger'),
            );
        });

        it('lets aria-label on the primitive override the name', () => {
            render(
                <Combobox.Root items={fruits} aria-label="Fruit">
                    <Combobox.TriggerPrimitive aria-label="Show fruits">
                        <Combobox.ValuePrimitive />
                    </Combobox.TriggerPrimitive>
                </Combobox.Root>,
            );

            expect(screen.getByRole('combobox', { name: 'Show fruits' })).toBeInTheDocument();
        });

        it('focuses the search input when it opens', async () => {
            render(<TriggerCombobox />);

            await userEvent.click(screen.getByTestId('trigger'));

            await waitFor(() => expect(screen.getByPlaceholderText('Search fruits')).toHaveFocus());
        });

        it('keeps the placeholder of the trigger and the search input apart', async () => {
            render(<TriggerCombobox />);

            await userEvent.click(screen.getByTestId('trigger'));

            expect(screen.getByTestId('trigger')).toHaveTextContent('Select a fruit');
            expect(screen.getByPlaceholderText('Search fruits')).toBeInTheDocument();
            expect(screen.queryByPlaceholderText('Select a fruit')).not.toBeInTheDocument();
        });

        it('marks only the trigger as invalid', async () => {
            render(<TriggerCombobox invalid />);

            await userEvent.click(screen.getByTestId('trigger'));

            expect(screen.getByTestId('trigger')).toHaveAttribute('aria-invalid', 'true');
            expect(screen.getByPlaceholderText('Search fruits')).not.toHaveAttribute(
                'aria-invalid',
            );
        });

        it('places the search input above the empty message and outside the list', async () => {
            render(<TriggerCombobox />);

            await userEvent.click(screen.getByTestId('trigger'));
            const input = screen.getByPlaceholderText('Search fruits');
            await userEvent.type(input, 'zz');

            expect(screen.getByText('No results')).toBeInTheDocument();
            expect(screen.queryAllByRole('option')).toHaveLength(0);
            expect(
                input.compareDocumentPosition(screen.getByText('No results')) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            expect(screen.getByRole('listbox')).not.toContainElement(input);
        });

        it('filters the options by the search text', async () => {
            render(<TriggerCombobox />);

            await userEvent.click(screen.getByTestId('trigger'));
            await userEvent.type(screen.getByPlaceholderText('Search fruits'), 'an');

            expect(optionNames()).toEqual(['Banana', 'Durian']);
        });

        it('clears only the search text with the clear button in the popup', async () => {
            const onValueChange = vi.fn();
            render(<TriggerCombobox defaultValue="Banana" onValueChange={onValueChange} />);
            const trigger = screen.getByTestId('trigger');

            await userEvent.click(trigger);
            const search = await screen.findByPlaceholderText('Search fruits');
            await userEvent.type(search, 'an');
            await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

            expect(search).toHaveValue('');
            expect(search).toHaveFocus();
            expect(screen.getByTestId('popup')).toBeInTheDocument();
            expect(trigger).toHaveTextContent('Banana');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
        });

        it('has no clear button in the popup while the search text is empty, even with a value', async () => {
            render(<TriggerCombobox defaultValue="Banana" />);

            await userEvent.click(screen.getByTestId('trigger'));
            await screen.findByPlaceholderText('Search fruits');

            expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('has no violations with the popup open', async () => {
            const { container } = render(<TriggerCombobox defaultValue="Banana" defaultOpen />);

            await expectNoA11yViolations(container);
            expect(
                await axe(screen.getByTestId('popup'), { rules: { region: { enabled: false } } }),
            ).toHaveNoViolations();
        });
    });

    describe('popup position', () => {
        // jsdom has no layout, so Base UI never flips the popup and `data-side` and `data-align`
        // keep the requested values. These tests check the requested position, not a measured one.
        const patterns = [
            ['input group', TestCombobox],
            ['trigger', TriggerCombobox],
        ] as const;

        // The positioner is the direct parent of the popup that `Combobox.Popup` renders.
        const findPositioner = async () => {
            const popup = await screen.findByTestId('popup');

            return popup.parentElement as HTMLElement;
        };

        it.each(patterns)(
            'opens below the %s and aligned to its start by default',
            async (_, Pattern) => {
                render(<Pattern defaultOpen />);
                const positioner = await findPositioner();

                expect(positioner).toHaveAttribute('data-side', 'bottom');
                expect(positioner).toHaveAttribute('data-align', 'start');
            },
        );

        it.each(patterns)('takes side and align from Root with the %s', async (_, Pattern) => {
            render(<Pattern side="top" align="end" defaultOpen />);
            const positioner = await findPositioner();

            expect(positioner).toHaveAttribute('data-side', 'top');
            expect(positioner).toHaveAttribute('data-align', 'end');
        });

        it('lets side and align on the positioner primitive win over Root', async () => {
            render(
                <Combobox.Root items={fruits} aria-label="Fruit" side="top" align="end" defaultOpen>
                    <Combobox.InputGroup />
                    <Combobox.PortalPrimitive>
                        <Combobox.PositionerPrimitive
                            data-testid="positioner"
                            side="left"
                            align="center"
                        >
                            <Combobox.PopupPrimitive>
                                <Combobox.ListPrimitive>{renderItem}</Combobox.ListPrimitive>
                            </Combobox.PopupPrimitive>
                        </Combobox.PositionerPrimitive>
                    </Combobox.PortalPrimitive>
                </Combobox.Root>,
            );
            const positioner = await screen.findByTestId('positioner');

            expect(positioner).toHaveAttribute('data-side', 'left');
            expect(positioner).toHaveAttribute('data-align', 'center');
        });

        it('falls back to Root when the positioner primitive passes undefined', async () => {
            render(
                <Combobox.Root items={fruits} aria-label="Fruit" side="top" align="end" defaultOpen>
                    <Combobox.InputGroup />
                    <Combobox.PortalPrimitive>
                        <Combobox.PositionerPrimitive
                            data-testid="positioner"
                            side={undefined}
                            align={undefined}
                        >
                            <Combobox.PopupPrimitive>
                                <Combobox.ListPrimitive>{renderItem}</Combobox.ListPrimitive>
                            </Combobox.PopupPrimitive>
                        </Combobox.PositionerPrimitive>
                    </Combobox.PortalPrimitive>
                </Combobox.Root>,
            );
            const positioner = await screen.findByTestId('positioner');

            expect(positioner).toHaveAttribute('data-side', 'top');
            expect(positioner).toHaveAttribute('data-align', 'end');
        });

        it('keeps the other value from Root when the positioner primitive sets only one', async () => {
            render(
                <Combobox.Root items={fruits} aria-label="Fruit" side="top" align="end" defaultOpen>
                    <Combobox.InputGroup />
                    <Combobox.PortalPrimitive>
                        <Combobox.PositionerPrimitive data-testid="positioner" side="left">
                            <Combobox.PopupPrimitive>
                                <Combobox.ListPrimitive>{renderItem}</Combobox.ListPrimitive>
                            </Combobox.PopupPrimitive>
                        </Combobox.PositionerPrimitive>
                    </Combobox.PortalPrimitive>
                </Combobox.Root>,
            );
            const positioner = await screen.findByTestId('positioner');

            expect(positioner).toHaveAttribute('data-side', 'left');
            expect(positioner).toHaveAttribute('data-align', 'end');
        });
    });

    describe('item indicator', () => {
        it('renders before the label', async () => {
            render(<TestCombobox defaultValue="Apple" defaultOpen />);

            const option = await screen.findByRole('option', { name: 'Apple' });

            expect(option.firstElementChild?.querySelector('svg')).toBeInTheDocument();
            expect(option.lastChild?.textContent).toBe('Apple');
        });

        it('reserves its space only while a value is selected', async () => {
            render(<TriggerCombobox defaultOpen />);

            expect(await screen.findByRole('listbox')).not.toHaveAttribute('data-has-value');

            await userEvent.click(screen.getByRole('option', { name: 'Apple' }));
            await userEvent.click(screen.getByTestId('trigger'));

            expect(await screen.findByRole('listbox')).toHaveAttribute('data-has-value');
        });

        it('keeps the reserved space while filtering hides the selected option', async () => {
            render(<TriggerCombobox defaultValue="Banana" defaultOpen />);

            await userEvent.type(screen.getByPlaceholderText('Search fruits'), 'ch');

            expect(optionNames()).toEqual(['Cherry']);
            expect(screen.getByRole('listbox')).toHaveAttribute('data-has-value');
        });

        it('releases the reserved space after the value is cleared', async () => {
            const { rerender } = render(<TriggerCombobox value="Banana" defaultOpen />);

            expect(await screen.findByRole('listbox')).toHaveAttribute('data-has-value');

            rerender(<TriggerCombobox value={null} defaultOpen />);

            await waitFor(() =>
                expect(screen.getByRole('listbox')).not.toHaveAttribute('data-has-value'),
            );
        });
    });

    describe('icons', () => {
        const Custom = ({ testId }: { testId: string }) => (
            <svg data-testid={testId} width="10" height="12" />
        );

        it('sizes the default icons to fill their slot', () => {
            render(<TestCombobox defaultValue="Apple" />);

            for (const icon of [
                screen.getByTestId('group').firstElementChild?.querySelector('svg'),
                screen.getByRole('button', { name: 'Clear' }).querySelector('svg'),
            ]) {
                expect(icon).toHaveAttribute('width', '100%');
                expect(icon).toHaveAttribute('height', '100%');
            }
        });

        it('keeps the size of icons passed as children', async () => {
            render(
                <Combobox.Root items={fruits} aria-label="Fruit" defaultValue="Apple" defaultOpen>
                    <Combobox.TriggerPrimitive>
                        <Combobox.TriggerIconPrimitive>
                            <Custom testId="trigger-icon" />
                        </Combobox.TriggerIconPrimitive>
                    </Combobox.TriggerPrimitive>
                    <Combobox.Popup>
                        <Combobox.InputGroupPrimitive>
                            <Combobox.InputIconPrimitive>
                                <Custom testId="input-icon" />
                            </Combobox.InputIconPrimitive>
                            <Combobox.InputPrimitive />
                            <Combobox.ClearPrimitive>
                                <Custom testId="clear-icon" />
                            </Combobox.ClearPrimitive>
                        </Combobox.InputGroupPrimitive>
                        {(fruit: string) => (
                            <Combobox.ItemPrimitive key={fruit} value={fruit}>
                                <Combobox.ItemIndicatorPrimitive>
                                    <Custom testId="indicator-icon" />
                                </Combobox.ItemIndicatorPrimitive>
                                {fruit}
                            </Combobox.ItemPrimitive>
                        )}
                    </Combobox.Popup>
                </Combobox.Root>,
            );

            for (const id of ['trigger-icon', 'input-icon', 'clear-icon', 'indicator-icon']) {
                const icon = (await screen.findAllByTestId(id))[0];
                expect(icon).toHaveAttribute('width', '10');
                expect(icon).toHaveAttribute('height', '12');
            }
        });
    });

    describe('keyboard', () => {
        it('opens with ArrowDown and closes with Escape', async () => {
            render(<TestCombobox />);

            await userEvent.tab();
            await userEvent.keyboard('[ArrowDown]');
            expect(screen.getByRole('listbox')).toBeInTheDocument();

            await userEvent.keyboard('[Escape]');
            await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
        });

        it('selects the highlighted option with Enter', async () => {
            const onValueChange = vi.fn();
            render(<TestCombobox onValueChange={onValueChange} />);

            await userEvent.type(screen.getByRole('combobox'), 'che');
            await userEvent.keyboard('[ArrowDown][Enter]');

            expect(onValueChange).toHaveBeenLastCalledWith('Cherry', expect.anything());
            expect(screen.getByRole('combobox')).toHaveValue('Cherry');
        });
    });

    describe('states', () => {
        it('marks the group and input as disabled', () => {
            render(<TestCombobox disabled />);

            expect(screen.getByTestId('group')).toHaveAttribute('data-disabled');
            expect(screen.getByRole('combobox')).toBeDisabled();
        });

        it('marks the group and input as read-only and ignores typing', async () => {
            render(<TestCombobox readOnly defaultValue="Apple" />);
            const input = screen.getByRole('combobox');

            expect(screen.getByTestId('group')).toHaveAttribute('data-readonly');
            expect(input).toHaveAttribute('readonly');

            await userEvent.type(input, 'xyz');
            expect(input).toHaveValue('Apple');
        });

        it('marks the group and input as invalid', () => {
            render(<TestCombobox invalid />);

            expect(screen.getByTestId('group')).toHaveAttribute('data-invalid');
            expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
        });

        it('does not mark the group as invalid by default', () => {
            render(<TestCombobox />);

            expect(screen.getByTestId('group')).not.toHaveAttribute('data-invalid');
            expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-invalid');
        });
    });
    describe('keyboard clear in the popup', () => {
        it('reaches the Clear search button with Tab and clears the text with Enter', async () => {
            const onValueChange = vi.fn();
            render(<TriggerCombobox defaultValue="Banana" onValueChange={onValueChange} />);

            await userEvent.click(screen.getByTestId('trigger'));
            const search = await screen.findByPlaceholderText('Search fruits');
            await waitFor(() => expect(search).toHaveFocus());
            await userEvent.type(search, 'an');

            await userEvent.tab();
            const clear = screen.getByRole('button', { name: 'Clear search' });
            expect(clear).toHaveAttribute('tabindex', '0');
            expect(clear).toHaveFocus();

            await userEvent.keyboard('{Enter}');

            expect(search).toHaveValue('');
            expect(screen.getByTestId('popup')).toBeInTheDocument();
            expect(screen.getByTestId('trigger')).toHaveTextContent('Banana');
            expect(onValueChange).not.toHaveBeenCalled();
            await waitFor(() => expect(search).toHaveFocus());
        });

        it('keeps the top-level Clear button out of the tab order', () => {
            render(<TestCombobox defaultValue="Banana" />);

            expect(screen.getByRole('button', { name: 'Clear' })).toHaveAttribute('tabindex', '-1');
        });
    });

    describe('popup name warning', () => {
        beforeEach(() => vi.mocked(warn).mockClear());

        const renderWrapped = (wrapped: boolean) => {
            const search = <Combobox.InputGroup placeholder="Search fruits" />;

            return render(
                <Combobox.Root items={fruits} aria-label="Fruit" defaultOpen>
                    <Combobox.Trigger />
                    <Combobox.Popup data-testid="popup">
                        {wrapped ? <>{search}</> : search}
                        {renderItem}
                    </Combobox.Popup>
                </Combobox.Root>,
            );
        };

        it('warns once when the search field is wrapped in a Fragment', async () => {
            renderWrapped(true);

            await screen.findByTestId('popup');
            await waitFor(() =>
                expect(warn).toHaveBeenCalledWith(
                    expect.stringContaining('aria-label` or `aria-labelledby` to `Combobox.Root`'),
                ),
            );
        });

        it('does not warn when the search field is a direct child', async () => {
            renderWrapped(false);

            expect(await screen.findByTestId('popup')).toHaveAttribute('aria-label', 'Fruit');
            expect(warn).not.toHaveBeenCalled();
        });
    });

    describe('field validation', () => {
        it('does not paint the popup search field invalid, and the trigger keeps it', async () => {
            render(
                <Form>
                    <Field.Root name="fruit">
                        <Field.Label>Fruit</Field.Label>
                        <Combobox.Root items={fruits} required aria-label="Fruit">
                            <Combobox.Trigger data-testid="trigger" />
                            <Combobox.Popup>
                                <Combobox.InputGroup
                                    data-testid="search-group"
                                    placeholder="Search"
                                />
                                {renderItem}
                            </Combobox.Popup>
                        </Combobox.Root>
                        <Field.Error match="valueMissing">Pick one</Field.Error>
                    </Field.Root>
                    <button type="submit">Submit</button>
                </Form>,
            );
            await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
            await screen.findByText('Pick one');
            expect(screen.getByTestId('trigger')).toHaveAttribute('data-invalid');

            await userEvent.click(screen.getByTestId('trigger'));
            const group = await screen.findByTestId('search-group');

            expect(group).not.toHaveAttribute('data-invalid');
            expect(screen.getByPlaceholderText('Search')).not.toHaveAttribute('aria-invalid');
        });

        it('shows Field.RequiredSymbol for a required Combobox', () => {
            render(
                <Field.Root>
                    <Field.Label>
                        Fruit
                        <Field.RequiredSymbol data-testid="required" />
                    </Field.Label>
                    <Combobox.Root items={fruits} required>
                        <Combobox.InputGroup />
                        <Combobox.Popup>{renderItem}</Combobox.Popup>
                    </Combobox.Root>
                </Field.Root>,
            );

            expect(screen.getByTestId('required')).toBeInTheDocument();
        });
    });

    describe('erasing the input text', () => {
        it('clears the value with input-clear while the popup stays open', async () => {
            const onValueChange = vi.fn();
            render(<TestCombobox defaultValue="Banana" onValueChange={onValueChange} />);
            const input = screen.getByRole('combobox');

            await userEvent.click(input);
            expect(screen.getByRole('listbox')).toHaveAttribute('data-has-value');

            await userEvent.type(input, '{Backspace}'.repeat('Banana'.length));

            expect(onValueChange).toHaveBeenLastCalledWith(
                null,
                expect.objectContaining({ reason: 'input-clear' }),
            );
            expect(screen.getByRole('listbox')).not.toHaveAttribute('data-has-value');
        });
    });
});
