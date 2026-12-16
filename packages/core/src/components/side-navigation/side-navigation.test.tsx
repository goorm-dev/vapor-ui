import type { ComponentProps, ReactElement } from 'react';
import { forwardRef, useState } from 'react';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { when } from '~/styles/mixins/logical-states';
import { describeConformance } from '~/test-utils/describe-conformance';

import { SideNavigation } from '.';

const RouterLink = forwardRef<HTMLAnchorElement, ComponentProps<'a'>>(
    ({ children, ...props }, ref) => (
        <a ref={ref} data-router-link {...props}>
            {children}
        </a>
    ),
);

const inRoot = (node: ReactElement) =>
    render(
        <SideNavigation.Root aria-label="Service">
            <SideNavigation.List>{node}</SideNavigation.List>
        </SideNavigation.Root>,
    );

const inGroup = (node: ReactElement) =>
    inRoot(<SideNavigation.Group defaultOpen>{node}</SideNavigation.Group>);

// A trigger points at its panel with aria-controls, so a group needs one to pass axe.
const withPanel = (node: ReactElement) =>
    inGroup(
        <>
            {node}
            <SideNavigation.Panel>
                <SideNavigation.Item>
                    <SideNavigation.SubLink href="/daily">Daily</SideNavigation.SubLink>
                </SideNavigation.Item>
            </SideNavigation.Panel>
        </>,
    );

const inPanel = (node: ReactElement) =>
    inGroup(
        <>
            <SideNavigation.Trigger>
                <SideNavigation.Label>Usage</SideNavigation.Label>
            </SideNavigation.Trigger>
            <SideNavigation.Panel>{node}</SideNavigation.Panel>
        </>,
    );

const SideNavigationTest = ({ group, ...props }: SideNavigationTestProps) => (
    <SideNavigation.Root aria-label="Service" {...props}>
        <SideNavigation.List>
            <SideNavigation.Item>
                <SideNavigation.Link href="/overview">
                    <SideNavigation.Label>Overview</SideNavigation.Label>
                </SideNavigation.Link>
            </SideNavigation.Item>
            <SideNavigation.Group {...group}>
                <SideNavigation.Trigger>
                    <SideNavigation.Label>Usage</SideNavigation.Label>
                </SideNavigation.Trigger>
                <SideNavigation.Panel>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="/usage/daily">
                            <SideNavigation.Label>Daily</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="/usage/monthly">
                            <SideNavigation.Label>Monthly</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                </SideNavigation.Panel>
            </SideNavigation.Group>
            <SideNavigation.Item>
                <SideNavigation.Link href="/settings">
                    <SideNavigation.Label>Settings</SideNavigation.Label>
                </SideNavigation.Link>
            </SideNavigation.Item>
        </SideNavigation.List>
    </SideNavigation.Root>
);

interface SideNavigationTestProps extends SideNavigation.Root.Props {
    group?: SideNavigation.Group.Props;
}

describe('<SideNavigation />', () => {
    afterEach(cleanup);

    describe('SideNavigation.Root', () => {
        describeConformance(
            <SideNavigation.Root aria-label="Service">
                <SideNavigation.List>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/">Home</SideNavigation.Link>
                    </SideNavigation.Item>
                </SideNavigation.List>
            </SideNavigation.Root>,
            () => ({ refInstanceof: HTMLElement }),
        );
    });

    describe('SideNavigation.List', () => {
        describeConformance(
            <SideNavigation.List>
                <SideNavigation.Item>
                    <SideNavigation.Link href="/">Home</SideNavigation.Link>
                </SideNavigation.Item>
            </SideNavigation.List>,
            () => ({
                refInstanceof: HTMLUListElement,
                render: (node) =>
                    render(<SideNavigation.Root aria-label="Service">{node}</SideNavigation.Root>),
            }),
        );
    });

    describe('SideNavigation.Item', () => {
        describeConformance(
            <SideNavigation.Item>
                <SideNavigation.Link href="/">Home</SideNavigation.Link>
            </SideNavigation.Item>,
            () => ({ refInstanceof: HTMLLIElement, render: inRoot }),
        );
    });

    describe('SideNavigation.Link', () => {
        describeConformance(
            <SideNavigation.Link href="/">
                <SideNavigation.Label>Home</SideNavigation.Label>
            </SideNavigation.Link>,
            () => ({
                refInstanceof: HTMLAnchorElement,
                render: (node) => inRoot(<SideNavigation.Item>{node}</SideNavigation.Item>),
            }),
        );
    });

    describe('SideNavigation.Label', () => {
        describeConformance(<SideNavigation.Label>Home</SideNavigation.Label>, () => ({
            refInstanceof: HTMLSpanElement,
            render: (node) =>
                inRoot(
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/">{node}</SideNavigation.Link>
                    </SideNavigation.Item>,
                ),
        }));
    });

    describe('SideNavigation.Group', () => {
        describeConformance(
            <SideNavigation.Group defaultOpen>
                <SideNavigation.Trigger>Usage</SideNavigation.Trigger>
                <SideNavigation.Panel>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="/daily">Daily</SideNavigation.SubLink>
                    </SideNavigation.Item>
                </SideNavigation.Panel>
            </SideNavigation.Group>,
            () => ({ refInstanceof: HTMLLIElement, render: inRoot }),
        );
    });

    describe('SideNavigation.Trigger', () => {
        describeConformance(<SideNavigation.Trigger>Usage</SideNavigation.Trigger>, () => ({
            refInstanceof: HTMLButtonElement,
            render: withPanel,
        }));
    });

    describe('SideNavigation.TriggerPrimitive', () => {
        describeConformance(
            <SideNavigation.TriggerPrimitive>Usage</SideNavigation.TriggerPrimitive>,
            () => ({ refInstanceof: HTMLButtonElement, render: withPanel }),
        );
    });

    describe('SideNavigation.TriggerIndicatorPrimitive', () => {
        describeConformance(<SideNavigation.TriggerIndicatorPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: (node) =>
                withPanel(
                    <SideNavigation.TriggerPrimitive>
                        Usage
                        {node}
                    </SideNavigation.TriggerPrimitive>,
                ),
        }));
    });

    describe('SideNavigation.Panel', () => {
        describeConformance(
            <SideNavigation.Panel>
                <SideNavigation.Item>
                    <SideNavigation.SubLink href="/daily">Daily</SideNavigation.SubLink>
                </SideNavigation.Item>
            </SideNavigation.Panel>,
            () => ({
                refInstanceof: HTMLUListElement,
                render: (node) =>
                    inGroup(
                        <>
                            <SideNavigation.Trigger>Usage</SideNavigation.Trigger>
                            {node}
                        </>,
                    ),
            }),
        );
    });

    describe('SideNavigation.SubLink', () => {
        describeConformance(
            <SideNavigation.SubLink href="/daily">
                <SideNavigation.Label>Daily</SideNavigation.Label>
            </SideNavigation.SubLink>,
            () => ({
                refInstanceof: HTMLAnchorElement,
                render: (node) => inPanel(<SideNavigation.Item>{node}</SideNavigation.Item>),
            }),
        );
    });

    it('should render the parts as a nested list inside a navigation landmark', () => {
        render(<SideNavigationTest group={{ defaultOpen: true }} />);

        const nav = screen.getByRole('navigation', { name: 'Service' });
        const [list, panel] = screen.getAllByRole('list');

        expect(nav.tagName).toBe('NAV');
        expect(nav).toContainElement(list);
        expect(list).toContainElement(panel);
        expect(panel.tagName).toBe('UL');
        expect(screen.getAllByRole('listitem')).toHaveLength(5);
        expect(screen.getByRole('button', { name: 'Usage' }).tagName).toBe('BUTTON');
        expect(screen.getByRole('link', { name: 'Overview' }).tagName).toBe('A');
    });
    describe('accessibility', () => {
        it('should have no a11y violations with an open group', async () => {
            const { container } = render(<SideNavigationTest group={{ defaultOpen: true }} />);

            expect(await axe(container)).toHaveNoViolations();
        });

        it('should have no a11y violations with the current page and disabled parts', async () => {
            const { container } = render(
                <SideNavigation.Root aria-label="Service">
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/overview" current>
                                <SideNavigation.Label>Overview</SideNavigation.Label>
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                        <SideNavigation.Group defaultOpen>
                            <SideNavigation.Trigger disabled>
                                <SideNavigation.Label>Usage</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="/usage/daily" current disabled>
                                        <SideNavigation.Label>Daily</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                    </SideNavigation.List>
                </SideNavigation.Root>,
            );

            expect(await axe(container)).toHaveNoViolations();
        });

        it('should have no a11y violations with an action button next to a link', async () => {
            const { container } = render(
                <SideNavigation.Root aria-label="Service">
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/projects">
                                <SideNavigation.Label>Projects</SideNavigation.Label>
                            </SideNavigation.Link>
                            <button type="button" aria-label="Add project">
                                +
                            </button>
                        </SideNavigation.Item>
                        <SideNavigation.Group defaultOpen>
                            <SideNavigation.Trigger>
                                <SideNavigation.Label>Usage</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="/usage/daily">
                                        <SideNavigation.Label>Daily</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                    <button type="button" aria-label="Daily options">
                                        ⋯
                                    </button>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                    </SideNavigation.List>
                </SideNavigation.Root>,
            );

            expect(await axe(container)).toHaveNoViolations();
        });

        it('should hide the chevron from assistive technologies', () => {
            render(<SideNavigationTest />);

            const trigger = screen.getByRole('button', { name: 'Usage' });

            expect(trigger.querySelector('[aria-hidden="true"]')).toContainHTML('<svg');
        });
    });

    describe('keyboard navigation', () => {
        it('should move focus through links and the trigger in DOM order with Tab', async () => {
            const user = userEvent.setup();
            render(<SideNavigationTest group={{ defaultOpen: true }} />);

            for (const name of ['Overview', 'Usage', 'Daily', 'Monthly', 'Settings']) {
                await user.tab();
                expect(document.activeElement).toHaveAccessibleName(name);
            }

            await user.tab({ shift: true });
            expect(screen.getByRole('link', { name: 'Monthly' })).toHaveFocus();
        });

        it('should move focus from a link to the action button next to it', async () => {
            const user = userEvent.setup();
            render(
                <SideNavigation.Root aria-label="Service">
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/projects">Projects</SideNavigation.Link>
                            <button type="button" aria-label="Add project" />
                        </SideNavigation.Item>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/settings">Settings</SideNavigation.Link>
                        </SideNavigation.Item>
                    </SideNavigation.List>
                </SideNavigation.Root>,
            );

            await user.tab();
            await user.tab();
            expect(screen.getByRole('button', { name: 'Add project' })).toHaveFocus();

            await user.tab();
            expect(screen.getByRole('link', { name: 'Settings' })).toHaveFocus();
        });

        it('should skip the sub links of a closed group with Tab', async () => {
            const user = userEvent.setup();
            render(<SideNavigationTest />);

            await user.tab();
            await user.tab();
            expect(screen.getByRole('button', { name: 'Usage' })).toHaveFocus();

            await user.tab();
            expect(screen.getByRole('link', { name: 'Settings' })).toHaveFocus();
        });

        it('should not move focus with the arrow keys', async () => {
            const user = userEvent.setup();
            render(<SideNavigationTest group={{ defaultOpen: true }} />);

            await user.tab();
            await user.tab();
            const trigger = screen.getByRole('button', { name: 'Usage' });

            await user.keyboard('{ArrowDown}');
            expect(trigger).toHaveFocus();

            await user.keyboard('{ArrowUp}');
            expect(trigger).toHaveFocus();
        });

        it.each(['{Enter}', ' '])(
            'should toggle the group when the trigger gets %j',
            async (key) => {
                const user = userEvent.setup();
                render(<SideNavigationTest />);

                await user.tab();
                await user.tab();
                const trigger = screen.getByRole('button', { name: 'Usage' });

                await user.keyboard(key);
                expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument();
                expect(trigger).toHaveAttribute('aria-expanded', 'true');

                await user.keyboard(key);
                expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();
                expect(trigger).toHaveAttribute('aria-expanded', 'false');
            },
        );
    });

    describe('pointer interaction', () => {
        it('should open and close the group when the trigger is clicked', async () => {
            const user = userEvent.setup();
            render(<SideNavigationTest />);

            const trigger = screen.getByRole('button', { name: 'Usage' });
            expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();

            await user.click(trigger);
            expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument();
            expect(trigger).toHaveFocus();

            await user.click(trigger);
            expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();
        });

        it('should point the trigger at its panel with aria-controls', async () => {
            const user = userEvent.setup();
            render(<SideNavigationTest />);

            const trigger = screen.getByRole('button', { name: 'Usage' });
            await user.click(trigger);

            const [, panel] = screen.getAllByRole('list');
            expect(trigger).toHaveAttribute('aria-controls', panel.id);
        });

        it('should open the groups independently of each other', async () => {
            const user = userEvent.setup();
            render(
                <SideNavigation.Root aria-label="Service">
                    <SideNavigation.List>
                        {['A', 'B'].map((name) => (
                            <SideNavigation.Group key={name}>
                                <SideNavigation.Trigger>{`Group ${name}`}</SideNavigation.Trigger>
                                <SideNavigation.Panel>
                                    <SideNavigation.Item>
                                        <SideNavigation.SubLink href="#">
                                            {`Sub ${name}`}
                                        </SideNavigation.SubLink>
                                    </SideNavigation.Item>
                                </SideNavigation.Panel>
                            </SideNavigation.Group>
                        ))}
                    </SideNavigation.List>
                </SideNavigation.Root>,
            );

            await user.click(screen.getByRole('button', { name: 'Group A' }));
            await user.click(screen.getByRole('button', { name: 'Group B' }));

            expect(screen.getByRole('link', { name: 'Sub A' })).toBeInTheDocument();
            expect(screen.getByRole('link', { name: 'Sub B' })).toBeInTheDocument();
        });

        it('should render the element given to render in place of the link', () => {
            inRoot(
                <SideNavigation.Item>
                    <SideNavigation.Link href="/overview" current render={<RouterLink />}>
                        Overview
                    </SideNavigation.Link>
                </SideNavigation.Item>,
            );

            const link = screen.getByRole('link', { name: 'Overview' });

            expect(link).toHaveAttribute('data-router-link');
            expect(link).toHaveAttribute('href', '/overview');
            expect(link).toHaveAttribute('aria-current', 'page');
        });
    });

    describe('prop: open', () => {
        it('should start closed when defaultOpen is not set', () => {
            render(<SideNavigationTest />);

            expect(screen.getByRole('button', { name: 'Usage' })).toHaveAttribute(
                'aria-expanded',
                'false',
            );
            expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();
        });

        it('should start open when defaultOpen is set', () => {
            render(<SideNavigationTest group={{ defaultOpen: true }} />);

            expect(screen.getByRole('button', { name: 'Usage' })).toHaveAttribute(
                'aria-expanded',
                'true',
            );
            expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument();
        });

        it('should call onOpenChange with the next open state', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            render(<SideNavigationTest group={{ onOpenChange }} />);

            await user.click(screen.getByRole('button', { name: 'Usage' }));
            expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything());

            await user.click(screen.getByRole('button', { name: 'Usage' }));
            expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
        });

        it('should follow the open prop and ignore the trigger when it is controlled', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            const { rerender } = render(
                <SideNavigationTest group={{ open: false, onOpenChange }} />,
            );

            await user.click(screen.getByRole('button', { name: 'Usage' }));
            expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
            expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();

            rerender(<SideNavigationTest group={{ open: true, onOpenChange }} />);
            expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument();
        });

        it('should toggle when the parent updates the open state from onOpenChange', async () => {
            const user = userEvent.setup();
            const ControlledTest = () => {
                const [open, setOpen] = useState(false);

                return <SideNavigationTest group={{ open, onOpenChange: setOpen }} />;
            };
            render(<ControlledTest />);

            await user.click(screen.getByRole('button', { name: 'Usage' }));
            expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument();

            await user.click(screen.getByRole('button', { name: 'Usage' }));
            expect(screen.queryByRole('link', { name: 'Daily' })).not.toBeInTheDocument();
        });

        it('should keep the sub links in the DOM while closed when the panel is keepMounted', () => {
            inRoot(
                <SideNavigation.Group>
                    <SideNavigation.Trigger>Usage</SideNavigation.Trigger>
                    <SideNavigation.Panel keepMounted>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="/daily">Daily</SideNavigation.SubLink>
                        </SideNavigation.Item>
                    </SideNavigation.Panel>
                </SideNavigation.Group>,
            );

            expect(screen.getByText('Daily')).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Usage' })).toHaveAttribute(
                'aria-expanded',
                'false',
            );
        });

        it('should not open a group because it holds the current page', () => {
            inRoot(
                <SideNavigation.Group>
                    <SideNavigation.Trigger>Usage</SideNavigation.Trigger>
                    <SideNavigation.Panel>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="/usage/daily" current>
                                Daily
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                    </SideNavigation.Panel>
                </SideNavigation.Group>,
            );

            expect(screen.getByRole('button', { name: 'Usage' })).toHaveAttribute(
                'aria-expanded',
                'false',
            );
        });
    });

    describe('prop: current', () => {
        it('should mark a link and a sub link as the current page', () => {
            inRoot(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/overview" current>
                            Overview
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                    <SideNavigation.Group defaultOpen>
                        <SideNavigation.Trigger>Usage</SideNavigation.Trigger>
                        <SideNavigation.Panel>
                            <SideNavigation.Item>
                                <SideNavigation.SubLink href="/usage/daily" current>
                                    Daily
                                </SideNavigation.SubLink>
                            </SideNavigation.Item>
                        </SideNavigation.Panel>
                    </SideNavigation.Group>
                </>,
            );

            for (const name of ['Overview', 'Daily']) {
                const link = screen.getByRole('link', { name });

                expect(link).toHaveAttribute('aria-current', 'page');
                expect(link).toHaveAttribute('data-current');
            }
            expect(screen.getByRole('button', { name: 'Usage' })).not.toHaveAttribute(
                'aria-current',
            );
        });

        it('should not mark a link as the current page by default', () => {
            render(<SideNavigationTest group={{ defaultOpen: true }} />);

            for (const link of screen.getAllByRole('link')) {
                expect(link).not.toHaveAttribute('aria-current');
                expect(link).not.toHaveAttribute('data-current');
            }
        });

        it('should pass the current state to a className function', () => {
            const className = (state: SideNavigation.Link.State) =>
                state.current ? 'is-current' : 'is-idle';
            inRoot(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/overview" current className={className}>
                            Overview
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/settings" className={className}>
                            Settings
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                </>,
            );

            expect(screen.getByRole('link', { name: 'Overview' })).toHaveClass('is-current');
            expect(screen.getByRole('link', { name: 'Settings' })).toHaveClass('is-idle');
        });

        it('should give a current sub link the same classes as any other sub link', () => {
            inPanel(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="/daily" current>
                            Daily
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="/monthly">Monthly</SideNavigation.SubLink>
                    </SideNavigation.Item>
                </>,
            );

            // The current page changes color only, never the font weight, so no class toggles.
            expect(screen.getByRole('link', { name: 'Daily' }).className).toBe(
                screen.getByRole('link', { name: 'Monthly' }).className,
            );
        });
    });

    describe('prop: disabled', () => {
        it('should disable every link, sub link, and trigger when Root is disabled', () => {
            render(<SideNavigationTest disabled group={{ defaultOpen: true }} />);

            expect(screen.queryAllByRole('link')).toHaveLength(0);

            for (const name of ['Overview', 'Daily', 'Monthly', 'Settings']) {
                const link = screen.getByText(name).closest('a');

                expect(link).not.toHaveAttribute('href');
                expect(link).toHaveAttribute('aria-disabled', 'true');
                expect(link).toHaveAttribute('data-disabled');
            }
            expect(screen.getByRole('button', { name: 'Usage' })).toHaveAttribute('data-disabled');
        });

        it('should not disable anything by default', () => {
            render(<SideNavigationTest group={{ defaultOpen: true }} />);

            for (const link of screen.getAllByRole('link')) {
                expect(link).toHaveAttribute('href');
                expect(link).not.toHaveAttribute('aria-disabled');
            }
            expect(screen.getByRole('button', { name: 'Usage' })).not.toHaveAttribute(
                'data-disabled',
            );
        });

        it('should drop the href and take the link out of the tab order when disabled', async () => {
            const user = userEvent.setup();
            inRoot(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/overview" disabled>
                            Overview
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/settings">Settings</SideNavigation.Link>
                    </SideNavigation.Item>
                </>,
            );

            const link = screen.getByText('Overview');
            expect(link).not.toHaveAttribute('href');
            expect(link).toHaveAttribute('aria-disabled', 'true');

            await user.tab();
            expect(screen.getByRole('link', { name: 'Settings' })).toHaveFocus();
        });

        it('should keep a disabled trigger from toggling its group', async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            render(<SideNavigationTest disabled group={{ onOpenChange }} />);

            const trigger = screen.getByRole('button', { name: 'Usage' });
            await user.click(trigger);
            await user.keyboard('{Enter}');

            expect(onOpenChange).not.toHaveBeenCalled();
            expect(trigger).toHaveAttribute('aria-expanded', 'false');
        });

        it('should let a part set disabled to false when Root is disabled', () => {
            render(
                <SideNavigation.Root aria-label="Service" disabled>
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/overview" disabled={false}>
                                Overview
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="/settings">Settings</SideNavigation.Link>
                        </SideNavigation.Item>
                        <SideNavigation.Group defaultOpen>
                            <SideNavigation.Trigger disabled={false}>Usage</SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="/usage/daily" disabled={false}>
                                        Daily
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                    </SideNavigation.List>
                </SideNavigation.Root>,
            );

            expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('href');
            expect(screen.getByRole('link', { name: 'Daily' })).toHaveAttribute('href');
            expect(screen.getByRole('button', { name: 'Usage' })).not.toHaveAttribute(
                'data-disabled',
            );
            expect(screen.getByText('Settings')).not.toHaveAttribute('href');
        });

        it('should let a part set disabled to true when Root is not disabled', () => {
            inRoot(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/overview" disabled>
                            Overview
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/settings">Settings</SideNavigation.Link>
                    </SideNavigation.Item>
                </>,
            );

            expect(screen.getByText('Overview')).toHaveAttribute('aria-disabled', 'true');
            expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute(
                'aria-disabled',
            );
        });

        it('should keep the current page marked but not styled as current when disabled', () => {
            inRoot(
                <>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/overview" current disabled>
                            Disabled current
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.Link href="/settings" current>
                            Enabled current
                        </SideNavigation.Link>
                    </SideNavigation.Item>
                </>,
            );

            const currentSelector = when.current().replace('&', '');
            const disabledCurrent = screen.getByText('Disabled current');

            expect(disabledCurrent).toHaveAttribute('aria-current', 'page');
            expect(disabledCurrent.matches(currentSelector)).toBe(false);
            expect(screen.getByText('Enabled current').matches(currentSelector)).toBe(true);
        });
    });

    describe('SideNavigation.TriggerIndicatorPrimitive', () => {
        it('should render its children in place of the default chevron', () => {
            inGroup(
                <>
                    <SideNavigation.TriggerPrimitive>
                        Usage
                        <SideNavigation.TriggerIndicatorPrimitive>
                            <svg data-testid="custom-icon" />
                        </SideNavigation.TriggerIndicatorPrimitive>
                    </SideNavigation.TriggerPrimitive>
                    <SideNavigation.Panel />
                </>,
            );

            const indicator = screen.getByTestId('custom-icon').parentElement;

            expect(indicator).toHaveAttribute('aria-hidden', 'true');
            expect(indicator?.children).toHaveLength(1);
        });
    });
});
