import type { ReactNode } from 'react';
import { useState } from 'react';

import { axe } from '@repo/test-utils/axe';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Menu } from '.';

const renderMenu = (props: Partial<Menu.Root.Props> = {}, children?: ReactNode) =>
    render(
        <Menu.Root trigger={<button>Open menu</button>} {...props}>
            {children ?? (
                <>
                    <Menu.Item label="Copy" onClick={vi.fn()} />
                    <Menu.Item label="Paste" onClick={vi.fn()} />
                </>
            )}
        </Menu.Root>,
    );

const getMenu = () => screen.getByRole('menu');
const queryMenu = () => screen.queryByRole('menu');
const expectClosed = () => waitFor(() => expect(queryMenu()).not.toBeInTheDocument());

describe('Menu', () => {
    describe('opening and closing', () => {
        it('is closed until the trigger is clicked', async () => {
            const user = userEvent.setup();
            renderMenu();

            expect(queryMenu()).not.toBeInTheDocument();

            await user.click(screen.getByRole('button', { name: 'Open menu' }));

            expect(await screen.findByRole('menu')).toBeInTheDocument();
        });

        it('starts open with defaultOpen', () => {
            renderMenu({ defaultOpen: true });

            expect(getMenu()).toBeInTheDocument();
        });

        it('closes on Escape', async () => {
            const user = userEvent.setup();
            renderMenu({ defaultOpen: true });

            await user.keyboard('{Escape}');

            await expectClosed();
        });

        it('follows the open prop and reports a change without applying it', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            const { rerender } = renderMenu({ open: true, onOpenChange });

            await user.keyboard('{Escape}');

            expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
            expect(getMenu()).toBeInTheDocument();

            rerender(
                <Menu.Root open={false} trigger={<button>Open menu</button>}>
                    <Menu.Item label="Copy" onClick={vi.fn()} />
                </Menu.Root>,
            );

            await expectClosed();
        });

        it('opens from a controlled parent when it accepts the change', async () => {
            const user = userEvent.setup();
            const Controlled = () => {
                const [open, setOpen] = useState(false);

                return (
                    <Menu.Root
                        open={open}
                        onOpenChange={setOpen}
                        trigger={<button>Open menu</button>}
                    >
                        <Menu.Item label="Copy" onClick={vi.fn()} />
                    </Menu.Root>
                );
            };
            render(<Controlled />);

            await user.click(screen.getByRole('button', { name: 'Open menu' }));

            expect(await screen.findByRole('menu')).toBeInTheDocument();
        });
    });

    describe('Menu.Item', () => {
        it('calls onClick when clicked', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderMenu({ defaultOpen: true }, <Menu.Item label="Copy" onClick={onClick} />);

            await user.click(screen.getByRole('menuitem', { name: 'Copy' }));

            expect(onClick).toHaveBeenCalledOnce();
        });

        it('does not call onClick when isDisabled', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderMenu(
                { defaultOpen: true },
                <Menu.Item label="Copy" onClick={onClick} isDisabled />,
            );

            const item = screen.getByRole('menuitem', { name: 'Copy' });
            await user.click(item);

            expect(item).toHaveAttribute('aria-disabled', 'true');
            expect(onClick).not.toHaveBeenCalled();
        });

        it('shows the label and the description', () => {
            renderMenu(
                { defaultOpen: true },
                <Menu.Item label="Copy" description="Copy to the clipboard" onClick={vi.fn()} />,
            );

            expect(screen.getByRole('menuitem', { name: /Copy/ })).toHaveTextContent(
                'Copy to the clipboard',
            );
        });
    });

    describe('Menu.Group', () => {
        it('groups its items under the label', () => {
            renderMenu(
                { defaultOpen: true },
                <Menu.Group label="Edit">
                    <Menu.Item label="Copy" onClick={vi.fn()} />
                </Menu.Group>,
            );

            const group = screen.getByRole('group', { name: 'Edit' });

            expect(within(group).getByRole('menuitem', { name: 'Copy' })).toBeInTheDocument();
        });
    });

    describe('Menu.CheckGroup with mode="single"', () => {
        const renderSingle = (
            props: {
                value?: string;
                defaultValue?: string;
                onValueChange?: (value: string) => void;
            } = {},
        ) =>
            renderMenu(
                {},
                <Menu.CheckGroup mode="single" label="Sort by" {...props}>
                    <Menu.CheckItem label="Name" value="name" />
                    <Menu.CheckItem label="Date" value="date" />
                    <Menu.CheckItem label="Size" value="size" isDisabled />
                </Menu.CheckGroup>,
            );

        const open = async (user: ReturnType<typeof userEvent.setup>) => {
            await user.click(screen.getByRole('button', { name: 'Open menu' }));
            await screen.findByRole('menu');
        };

        it('starts on defaultValue and reports the item the user picks when uncontrolled', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderSingle({ defaultValue: 'name', onValueChange });
            await open(user);

            expect(screen.getByRole('menuitemradio', { name: 'Name' })).toBeChecked();
            expect(screen.getByRole('menuitemradio', { name: 'Date' })).not.toBeChecked();

            await user.click(screen.getByRole('menuitemradio', { name: 'Date' }));

            expect(onValueChange).toHaveBeenCalledExactlyOnceWith('date');
        });

        it('keeps the value it is given until the parent changes it', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderSingle({ value: 'name', onValueChange });
            await open(user);

            await user.click(screen.getByRole('menuitemradio', { name: 'Date' }));
            await expectClosed();
            await open(user);

            expect(onValueChange).toHaveBeenCalledExactlyOnceWith('date');
            expect(screen.getByRole('menuitemradio', { name: 'Name' })).toBeChecked();
            expect(screen.getByRole('menuitemradio', { name: 'Date' })).not.toBeChecked();
        });

        it('moves the selection when a controlled parent accepts the change', async () => {
            const user = userEvent.setup();
            const Controlled = () => {
                const [value, setValue] = useState('name');

                return (
                    <Menu.Root trigger={<button>Open menu</button>}>
                        <Menu.CheckGroup
                            mode="single"
                            label="Sort by"
                            value={value}
                            onValueChange={setValue}
                        >
                            <Menu.CheckItem label="Name" value="name" />
                            <Menu.CheckItem label="Date" value="date" />
                        </Menu.CheckGroup>
                    </Menu.Root>
                );
            };
            render(<Controlled />);
            await open(user);

            await user.click(screen.getByRole('menuitemradio', { name: 'Date' }));
            await expectClosed();
            await open(user);

            expect(screen.getByRole('menuitemradio', { name: 'Date' })).toBeChecked();
        });

        it('does not select a disabled item', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderSingle({ defaultValue: 'name', onValueChange });
            await open(user);

            const size = screen.getByRole('menuitemradio', { name: 'Size' });
            await user.click(size);

            expect(size).toHaveAttribute('aria-disabled', 'true');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(screen.getByRole('menuitemradio', { name: 'Name' })).toBeChecked();
        });
    });

    describe('Menu.CheckGroup with mode="multiple"', () => {
        const renderMultiple = (
            props: {
                value?: string[];
                defaultValue?: string[];
                onValueChange?: (value: string[]) => void;
            } = {},
        ) =>
            renderMenu(
                { defaultOpen: true },
                <Menu.CheckGroup mode="multiple" label="Columns" {...props}>
                    <Menu.CheckItem label="Name" value="name" />
                    <Menu.CheckItem label="Date" value="date" />
                    <Menu.CheckItem label="Size" value="size" isDisabled />
                </Menu.CheckGroup>,
            );

        it('toggles each item on its own when uncontrolled', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderMultiple({ defaultValue: ['name'], onValueChange });

            await user.click(screen.getByRole('menuitemcheckbox', { name: 'Date' }));

            expect(screen.getByRole('menuitemcheckbox', { name: 'Name' })).toBeChecked();
            expect(screen.getByRole('menuitemcheckbox', { name: 'Date' })).toBeChecked();
            expect(onValueChange).toHaveBeenLastCalledWith(['name', 'date']);

            await user.click(screen.getByRole('menuitemcheckbox', { name: 'Name' }));

            expect(screen.getByRole('menuitemcheckbox', { name: 'Name' })).not.toBeChecked();
            expect(screen.getByRole('menuitemcheckbox', { name: 'Date' })).toBeChecked();
            expect(onValueChange).toHaveBeenLastCalledWith(['date']);
        });

        it('keeps the value it is given until the parent changes it', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderMultiple({ value: ['name'], onValueChange });

            await user.click(screen.getByRole('menuitemcheckbox', { name: 'Date' }));

            expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['name', 'date']);
            expect(screen.getByRole('menuitemcheckbox', { name: 'Date' })).not.toBeChecked();
        });

        it('toggles when a controlled parent accepts the change', async () => {
            const user = userEvent.setup();
            const Controlled = () => {
                const [value, setValue] = useState<string[]>([]);

                return (
                    <Menu.Root defaultOpen trigger={<button>Open menu</button>}>
                        <Menu.CheckGroup
                            mode="multiple"
                            label="Columns"
                            value={value}
                            onValueChange={setValue}
                        >
                            <Menu.CheckItem label="Name" value="name" />
                            <Menu.CheckItem label="Date" value="date" />
                        </Menu.CheckGroup>
                    </Menu.Root>
                );
            };
            render(<Controlled />);

            await user.click(screen.getByRole('menuitemcheckbox', { name: 'Name' }));
            await user.click(screen.getByRole('menuitemcheckbox', { name: 'Date' }));

            expect(screen.getByRole('menuitemcheckbox', { name: 'Name' })).toBeChecked();
            expect(screen.getByRole('menuitemcheckbox', { name: 'Date' })).toBeChecked();
        });

        it('does not toggle a disabled item', async () => {
            const user = userEvent.setup();
            const onValueChange = vi.fn();
            renderMultiple({ defaultValue: [], onValueChange });

            const size = screen.getByRole('menuitemcheckbox', { name: 'Size' });
            await user.click(size);

            expect(size).not.toBeChecked();
            expect(onValueChange).not.toHaveBeenCalled();
        });
    });

    describe('Menu.CheckItem outside Menu.CheckGroup', () => {
        it('throws', () => {
            expect(() =>
                renderMenu({ defaultOpen: true }, <Menu.CheckItem label="Name" value="name" />),
            ).toThrow('MenuCheckGroupContext is missing');
        });
    });

    describe('nested Menu.Root', () => {
        const renderNested = (onClick = vi.fn()) =>
            renderMenu(
                { defaultOpen: true },
                <>
                    <Menu.Item label="Copy" onClick={vi.fn()} />
                    <Menu.Root trigger={<Menu.SubmenuItem label="Share" />}>
                        <Menu.Item label="Email" onClick={onClick} />
                    </Menu.Root>
                </>,
            );

        it('renders the nested trigger as an item of the parent menu', () => {
            renderNested();

            expect(within(getMenu()).getByRole('menuitem', { name: 'Share' })).toHaveAttribute(
                'aria-haspopup',
                'menu',
            );
            expect(screen.queryByRole('menuitem', { name: 'Email' })).not.toBeInTheDocument();
        });

        it('opens the submenu when its item is clicked', async () => {
            const user = userEvent.setup();
            renderNested();

            await user.click(screen.getByRole('menuitem', { name: 'Share' }));

            expect(await screen.findByRole('menuitem', { name: 'Email' })).toBeInTheDocument();
            expect(screen.getAllByRole('menu')).toHaveLength(2);
        });

        it('calls onClick for an item inside the submenu', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            renderNested(onClick);

            await user.click(screen.getByRole('menuitem', { name: 'Share' }));
            const email = await screen.findByRole('menuitem', { name: 'Email' });
            // happy-dom does not deliver a pointer click to the submenu popup, so the item is activated with
            // the keyboard. Moving focus into the submenu by arrow key depends on layout, which it cannot do.
            act(() => email.focus());
            await user.keyboard('{Enter}');

            expect(onClick).toHaveBeenCalledOnce();
        });
    });

    describe('accessibility', () => {
        it('has no axe violations while open', async () => {
            // happy-dom ignores the aria-hidden Base UI puts on the page behind a modal, so a trigger left
            // in the page would be reported as focusable hidden content.
            const { baseElement } = renderMenu(
                { trigger: undefined, defaultOpen: true },
                <>
                    <Menu.Item label="Copy" onClick={vi.fn()} />
                    <Menu.Group label="Edit">
                        <Menu.Item label="Paste" onClick={vi.fn()} />
                    </Menu.Group>
                    <Menu.CheckGroup mode="multiple" label="Columns" defaultValue={['name']}>
                        <Menu.CheckItem label="Name" value="name" />
                    </Menu.CheckGroup>
                </>,
            );
            await act(async () => {});

            expect(await axe(baseElement)).toHaveNoViolations();
        });
    });
});
