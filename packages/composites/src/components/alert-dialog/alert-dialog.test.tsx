import type { ReactElement } from 'react';
import { useRef, useState } from 'react';

import { axe } from '@repo/test-utils/axe';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@vapor-ui/core';

import { AlertDialog } from '.';

const DESCRIPTION = 'This cannot be undone.';

const renderAlertDialog = (props: Partial<AlertDialog.Root.Props> = {}) =>
    render(
        <AlertDialog.Root
            type="critical"
            title="Delete project"
            description={DESCRIPTION}
            trigger={<button>Open</button>}
            cancel={<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>}
            action={<AlertDialog.Action>Delete</AlertDialog.Action>}
            {...props}
        />,
    );

const getDialog = () => screen.getByRole('alertdialog');
const queryDialog = () => screen.queryByRole('alertdialog');
const expectClosed = () => waitFor(() => expect(queryDialog()).not.toBeInTheDocument());

describe('AlertDialog', () => {
    describe('opening and closing', () => {
        it('is closed until the trigger is clicked', async () => {
            const user = userEvent.setup();
            renderAlertDialog();

            expect(queryDialog()).not.toBeInTheDocument();

            await user.click(screen.getByRole('button', { name: 'Open' }));

            expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
        });

        it('starts open with defaultOpen', () => {
            renderAlertDialog({ defaultOpen: true });

            expect(getDialog()).toBeInTheDocument();
        });

        it('follows the open prop and reports a close request without closing itself', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            const { rerender } = renderAlertDialog({ open: true, onOpenChange });

            await user.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
            expect(getDialog()).toBeInTheDocument();

            rerender(
                <AlertDialog.Root
                    type="critical"
                    title="Delete project"
                    description={DESCRIPTION}
                    cancel={<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>}
                    action={<AlertDialog.Action>Delete</AlertDialog.Action>}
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
                    <AlertDialog.Root
                        type="confirm"
                        title="Publish"
                        description="Publish now?"
                        open={open}
                        onOpenChange={setOpen}
                        cancel={<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>}
                        action={<AlertDialog.Action>Publish</AlertDialog.Action>}
                    />
                );
            };
            render(<Controlled />);

            await user.click(screen.getByRole('button', { name: 'Publish' }));

            await expectClosed();
        });

        it('closes through actionsRef', async () => {
            const Harness = () => {
                const actionsRef = useRef<AlertDialog.Root.Actions>(null);

                return (
                    <>
                        <button onClick={() => actionsRef.current?.close()}>
                            Close from outside
                        </button>
                        <AlertDialog.Root
                            type="critical"
                            title="Delete project"
                            description={DESCRIPTION}
                            defaultOpen
                            actionsRef={actionsRef}
                            cancel={<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>}
                            action={<AlertDialog.Action>Delete</AlertDialog.Action>}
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

    describe('slots', () => {
        it('names the dialog by its title and describes it by its description', () => {
            renderAlertDialog({ defaultOpen: true });

            expect(
                screen.getByRole('alertdialog', { name: 'Delete project' }),
            ).toHaveAccessibleDescription(DESCRIPTION);
        });

        it('renders the body when children are given', () => {
            renderAlertDialog({ defaultOpen: true, children: <p>All files are removed.</p> });

            expect(screen.getByText('All files are removed.')).toBeInTheDocument();
        });

        it('renders the action and the cancel button', () => {
            renderAlertDialog({ defaultOpen: true });

            expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
        });
    });

    describe('type', () => {
        const classesOf = (element: ReactElement) => {
            const { unmount } = render(element);
            const classes = screen.getByRole('button', { name: 'Delete' }).classList;
            const result = [...classes];
            unmount();

            return result;
        };

        const actionClasses = (type: 'critical' | 'confirm') =>
            classesOf(
                <AlertDialog.Root
                    type={type}
                    title="Delete project"
                    description={DESCRIPTION}
                    defaultOpen
                    cancel={<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>}
                    action={<AlertDialog.Action>Delete</AlertDialog.Action>}
                />,
            );

        const buttonClasses = (colorPalette: 'danger' | 'primary') =>
            classesOf(
                <Button size="lg" colorPalette={colorPalette}>
                    Delete
                </Button>,
            );

        // The classes that make a Button danger rather than primary.
        const dangerOnly = buttonClasses('danger').filter(
            (name) => !buttonClasses('primary').includes(name),
        );

        it('has danger classes to look for', () => {
            expect(dangerOnly.length).toBeGreaterThan(0);
        });

        it('styles the action as danger for critical', () => {
            expect(actionClasses('critical')).toEqual(expect.arrayContaining(dangerOnly));
        });

        it('does not style the action as danger for confirm', () => {
            const classes = actionClasses('confirm');

            for (const name of dangerOnly) expect(classes).not.toContain(name);
        });
    });

    describe.each([
        ['AlertDialog.Action', 'action', 'Delete', AlertDialog.Action],
        ['AlertDialog.Cancel', 'cancel', 'Cancel', AlertDialog.Cancel],
    ] as const)('%s', (_, slot, name, Part) => {
        it('closes the dialog on click by default', async () => {
            const user = userEvent.setup();
            renderAlertDialog({ defaultOpen: true });

            await user.click(screen.getByRole('button', { name }));

            await expectClosed();
        });

        it('keeps the dialog open with closeOnClick={false}', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderAlertDialog({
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
            renderAlertDialog({
                defaultOpen: true,
                [slot]: <Part onClick={(event) => event.preventDefault()}>{name}</Part>,
            });

            await user.click(screen.getByRole('button', { name }));

            expect(getDialog()).toBeInTheDocument();
        });
    });

    describe('outside AlertDialog.Root', () => {
        it.each([
            ['AlertDialog.Action', <AlertDialog.Action key="action">Delete</AlertDialog.Action>],
            ['AlertDialog.Cancel', <AlertDialog.Cancel key="cancel">Cancel</AlertDialog.Cancel>],
        ])('throws when %s is rendered', (_, element) => {
            expect(() => render(element)).toThrow('AlertDialogContext is missing');
        });
    });

    describe('accessibility', () => {
        it('has no axe violations while open', async () => {
            // happy-dom ignores the aria-hidden Base UI puts on the page behind a modal, so a trigger left
            // in the page would be reported as focusable hidden content.
            const { baseElement } = renderAlertDialog({
                trigger: undefined,
                defaultOpen: true,
                children: <p>All files are removed.</p>,
            });
            await act(async () => {});

            expect(await axe(baseElement)).toHaveNoViolations();
        });
    });
});
