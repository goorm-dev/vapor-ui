import { useRef, useState } from 'react';

import { axe } from '@repo/test-utils/axe';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Dialog } from '.';

const DESCRIPTION = 'Review the details before saving.';

const renderDialog = (props: Partial<Dialog.Root.Props> = {}) =>
    render(
        <Dialog.Root
            title="Edit profile"
            description={DESCRIPTION}
            ariaLabels={{ close: 'Close dialog' }}
            trigger={<button>Open</button>}
            assistive={<Dialog.Assistive>Back</Dialog.Assistive>}
            action={<Dialog.Action>Save</Dialog.Action>}
            {...props}
        />,
    );

const getDialog = () => screen.getByRole('dialog');
const queryDialog = () => screen.queryByRole('dialog');
const expectClosed = () => waitFor(() => expect(queryDialog()).not.toBeInTheDocument());

describe('Dialog', () => {
    describe('opening and closing', () => {
        it('is closed until the trigger is clicked', async () => {
            const user = userEvent.setup();
            renderDialog();

            expect(queryDialog()).not.toBeInTheDocument();

            await user.click(screen.getByRole('button', { name: 'Open' }));

            expect(await screen.findByRole('dialog')).toBeInTheDocument();
        });

        it('starts open with defaultOpen', () => {
            renderDialog({ defaultOpen: true });

            expect(getDialog()).toBeInTheDocument();
        });

        it('closes on Escape', async () => {
            const user = userEvent.setup();
            renderDialog({ defaultOpen: true });

            await user.keyboard('{Escape}');

            await expectClosed();
        });

        it('closes when the close button is clicked', async () => {
            const user = userEvent.setup();
            renderDialog({ defaultOpen: true });

            await user.click(screen.getByRole('button', { name: 'Close dialog' }));

            await expectClosed();
        });

        it('reports each change through onOpenChange', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            renderDialog({ onOpenChange });

            await user.click(screen.getByRole('button', { name: 'Open' }));
            await user.click(await screen.findByRole('button', { name: 'Close dialog' }));

            expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false]);
        });

        it('follows the open prop and reports a close request without closing itself', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            const { rerender } = renderDialog({ open: true, onOpenChange });

            await user.click(screen.getByRole('button', { name: 'Close dialog' }));

            expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
            expect(getDialog()).toBeInTheDocument();

            rerender(
                <Dialog.Root
                    title="Edit profile"
                    ariaLabels={{ close: 'Close dialog' }}
                    open={false}
                />,
            );

            await expectClosed();
        });

        it('closes from a controlled parent when it accepts the change', async () => {
            const user = userEvent.setup();
            const Controlled = () => {
                const [open, setOpen] = useState(true);

                return (
                    <Dialog.Root
                        title="Edit profile"
                        ariaLabels={{ close: 'Close dialog' }}
                        open={open}
                        onOpenChange={setOpen}
                    />
                );
            };
            render(<Controlled />);

            await user.click(screen.getByRole('button', { name: 'Close dialog' }));

            await expectClosed();
        });

        it('closes through actionsRef', async () => {
            const Harness = () => {
                const actionsRef = useRef<Dialog.Root.Actions>(null);

                return (
                    <>
                        <button onClick={() => actionsRef.current?.close()}>
                            Close from outside
                        </button>
                        <Dialog.Root
                            title="Edit profile"
                            ariaLabels={{ close: 'Close dialog' }}
                            defaultOpen
                            actionsRef={actionsRef}
                        />
                    </>
                );
            };
            render(<Harness />);
            expect(getDialog()).toBeInTheDocument();

            await act(async () => {
                screen.getByRole('button', { name: 'Close from outside', hidden: true }).click();
            });

            await expectClosed();
        });
    });

    describe('ariaLabels', () => {
        it('names the close button with ariaLabels.close', () => {
            renderDialog({ defaultOpen: true, ariaLabels: { close: '닫기' } });

            expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
        });
    });

    describe('slots', () => {
        it('names the dialog by its title and describes it by its description', () => {
            renderDialog({ defaultOpen: true });

            expect(
                screen.getByRole('dialog', { name: 'Edit profile' }),
            ).toHaveAccessibleDescription(DESCRIPTION);
        });

        it('renders the body when children are given', () => {
            renderDialog({ defaultOpen: true, children: <p>Name and email.</p> });

            expect(screen.getByText('Name and email.')).toBeInTheDocument();
        });

        it('renders the action and the assistive button', () => {
            renderDialog({ defaultOpen: true });

            expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
        });

        it('renders only the title and the close button when every optional slot is left out', () => {
            renderDialog({
                defaultOpen: true,
                description: undefined,
                trigger: undefined,
                assistive: undefined,
                action: undefined,
            });

            const dialog = getDialog();

            expect(dialog).toHaveAccessibleName('Edit profile');
            expect(dialog).not.toHaveAccessibleDescription();
            expect(
                screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
            ).toEqual(['Close dialog']);
        });
    });

    describe.each([
        ['Dialog.Action', 'action', 'Save', Dialog.Action],
        ['Dialog.Assistive', 'assistive', 'Back', Dialog.Assistive],
    ] as const)('%s', (_, slot, name, Part) => {
        it('closes the dialog on click by default', async () => {
            const user = userEvent.setup();
            renderDialog({ defaultOpen: true });

            await user.click(screen.getByRole('button', { name }));

            await expectClosed();
        });

        it('keeps the dialog open with closeOnClick={false}', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderDialog({
                defaultOpen: true,
                [slot]: (
                    <Part closeOnClick={false} onClick={onClick}>
                        {name}
                    </Part>
                ),
            });

            await user.click(screen.getByRole('button', { name }));

            expect(onClick).toHaveBeenCalledOnce();
            expect(getDialog()).toBeInTheDocument();
        });

        it('keeps the dialog open when onClick prevents the default', async () => {
            const user = userEvent.setup();
            renderDialog({
                defaultOpen: true,
                [slot]: <Part onClick={(event) => event.preventDefault()}>{name}</Part>,
            });

            await user.click(screen.getByRole('button', { name }));

            expect(getDialog()).toBeInTheDocument();
        });

        it('passes the button props through', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderDialog({
                defaultOpen: true,
                [slot]: (
                    <Part disabled onClick={onClick}>
                        {name}
                    </Part>
                ),
            });

            const button = screen.getByRole('button', { name });
            await user.click(button);

            expect(button).toBeDisabled();
            expect(onClick).not.toHaveBeenCalled();
            expect(getDialog()).toBeInTheDocument();
        });
    });

    describe('outside Dialog.Root', () => {
        it.each([
            ['Dialog.Action', <Dialog.Action key="action">Save</Dialog.Action>],
            ['Dialog.Assistive', <Dialog.Assistive key="assistive">Back</Dialog.Assistive>],
        ])('throws when %s is rendered', (_, element) => {
            expect(() => render(element)).toThrow('DialogContext is missing');
        });
    });

    describe('accessibility', () => {
        it('has no axe violations while open', async () => {
            // happy-dom ignores the aria-hidden Base UI puts on the page behind a modal, so a trigger left
            // in the page would be reported as focusable hidden content.
            const { baseElement } = renderDialog({
                trigger: undefined,
                defaultOpen: true,
                children: <p>Name and email.</p>,
            });
            await act(async () => {});

            expect(await axe(baseElement)).toHaveNoViolations();
        });
    });
});
