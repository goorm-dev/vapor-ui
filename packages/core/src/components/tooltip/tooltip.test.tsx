import type { ReactElement } from 'react';
import { act } from 'react';

import { cleanup, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Tooltip } from '.';

const OPEN_DELAY = 1000;
const CLOSE_DELAY = 100;

interface TooltipTestProps extends Tooltip.Root.Props {
    delay?: number;
    closeDelay?: number;
}

const renderInRoot = (node: ReactElement) =>
    render(
        <Tooltip.Root open>
            <Tooltip.Trigger>Hover me</Tooltip.Trigger>
            {node}
        </Tooltip.Root>,
    );

const TooltipTest = ({ delay, closeDelay, ...rootProps }: TooltipTestProps) => {
    return (
        <Tooltip.Root {...rootProps}>
            <Tooltip.Trigger delay={delay} closeDelay={closeDelay}>
                Hover me
            </Tooltip.Trigger>
            <Tooltip.Popup>Tooltip content</Tooltip.Popup>
        </Tooltip.Root>
    );
};

describe('<Tooltip.Root />', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    });

    afterEach(cleanup);

    // Tooltip.Root is a context provider without a DOM element of its own, so it is left out.

    describeConformance(<Tooltip.Trigger>Hover me</Tooltip.Trigger>, () => ({
        refInstanceof: HTMLButtonElement,
        render: (node) =>
            render(
                <Tooltip.Root>
                    {node}
                    <Tooltip.Popup>Tooltip content</Tooltip.Popup>
                </Tooltip.Root>,
            ),
    }));

    describeConformance(
        <Tooltip.PortalPrimitive>
            <Tooltip.PositionerPrimitive>
                <Tooltip.PopupPrimitive>Tooltip content</Tooltip.PopupPrimitive>
            </Tooltip.PositionerPrimitive>
        </Tooltip.PortalPrimitive>,
        () => ({ refInstanceof: HTMLDivElement, render: renderInRoot }),
    );

    describeConformance(
        <Tooltip.PositionerPrimitive>
            <Tooltip.PopupPrimitive>Tooltip content</Tooltip.PopupPrimitive>
        </Tooltip.PositionerPrimitive>,
        () => ({
            refInstanceof: HTMLDivElement,
            render: (node) =>
                renderInRoot(<Tooltip.PortalPrimitive>{node}</Tooltip.PortalPrimitive>),
        }),
    );

    describeConformance(<Tooltip.PopupPrimitive>Tooltip content</Tooltip.PopupPrimitive>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            renderInRoot(
                <Tooltip.PortalPrimitive>
                    <Tooltip.PositionerPrimitive>{node}</Tooltip.PositionerPrimitive>
                </Tooltip.PortalPrimitive>,
            ),
    }));

    describeConformance(<Tooltip.Popup>Tooltip content</Tooltip.Popup>, () => ({
        refInstanceof: HTMLDivElement,
        render: renderInRoot,
    }));

    it('should have no a11y violations', async () => {
        await act(async () => {
            const rendered = render(<TooltipTest open />);
            const results = await axe(rendered.container);

            expect(results).toHaveNoViolations();
        });
    });

    it('should open when trigger is hovered', async () => {
        const rendered = render(<TooltipTest delay={OPEN_DELAY} />);
        const trigger = rendered.getByRole('button', { name: 'Hover me' });

        await userEvent.hover(trigger);

        act(() => vi.advanceTimersByTime(OPEN_DELAY));
        expect(rendered.getByText('Tooltip content')).not.toBeNull();
    });

    it('should close when the trigger is unhovered', async () => {
        const rendered = render(<TooltipTest delay={OPEN_DELAY} closeDelay={CLOSE_DELAY} />);
        const trigger = rendered.getByRole('button', { name: 'Hover me' });

        await userEvent.hover(trigger);

        act(() => vi.advanceTimersByTime(OPEN_DELAY));
        expect(rendered.getByText('Tooltip content')).not.toBeNull();

        await userEvent.unhover(trigger);

        act(() => vi.advanceTimersByTime(CLOSE_DELAY));
        await waitFor(() => expect(rendered.queryByText('Tooltip content')).toBeNull());
    });

    it('should open immediately when the trigger is focused', async () => {
        const rendered = render(<TooltipTest delay={OPEN_DELAY} />);
        const trigger = rendered.getByRole('button', { name: 'Hover me' });

        act(() => trigger.focus());
        expect(rendered.getByText('Tooltip content')).not.toBeNull();
    });

    it('should close when the trigger is unfocused', async () => {
        const rendered = render(<TooltipTest delay={OPEN_DELAY} closeDelay={CLOSE_DELAY} />);
        const trigger = rendered.getByRole('button', { name: 'Hover me' });

        act(() => trigger.focus());
        act(() => vi.advanceTimersByTime(OPEN_DELAY));

        expect(rendered.getByText('Tooltip content')).not.toBeNull();

        act(() => trigger.blur());

        act(() => vi.advanceTimersByTime(CLOSE_DELAY));

        await waitFor(() => expect(rendered.queryByText('Tooltip content')).toBeNull());
    });

    describe('prop: keepMounted', () => {
        it('should not close when provided keepMounted and closed', async () => {
            const rendered = render(
                <Tooltip.Root>
                    <Tooltip.Trigger delay={0}>Hover me</Tooltip.Trigger>
                    <Tooltip.Popup portalElement={<Tooltip.PortalPrimitive keepMounted />}>
                        Tooltip content
                    </Tooltip.Popup>
                </Tooltip.Root>,
            );

            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            expect(rendered.getByText('Tooltip content')).not.toBeNull();

            await userEvent.unhover(trigger);

            expect(rendered.getByText('Tooltip content')).not.toBeNull();
        });
    });

    describe('prop: delay', () => {
        it('should open after delay', async () => {
            const rendered = render(<TooltipTest delay={OPEN_DELAY} />);
            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            act(() => vi.advanceTimersByTime(OPEN_DELAY));
            expect(rendered.getByText('Tooltip content')).not.toBeNull();
        });
    });

    describe('prop: closeDelay', () => {
        it('should close after closeDelay', async () => {
            const rendered = render(<TooltipTest delay={OPEN_DELAY} closeDelay={CLOSE_DELAY} />);
            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            act(() => vi.advanceTimersByTime(OPEN_DELAY));
            expect(rendered.getByText('Tooltip content')).not.toBeNull();

            await userEvent.unhover(trigger);

            act(() => vi.advanceTimersByTime(CLOSE_DELAY));
            await waitFor(() => expect(rendered.queryByText('Tooltip content')).toBeNull());
        });
    });

    describe('disabled', () => {
        it('should not open when disabled', async () => {
            const rendered = render(<TooltipTest delay={0} disabled />);
            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            expect(rendered.queryByText('Tooltip content')).toBeNull();
        });
    });

    describe('prop: disableHoverablePopup', () => {
        it('should apply pointer-events: none to positioner when disableHoverablePopup is true', async () => {
            const rendered = render(
                <Tooltip.Root disableHoverablePopup>
                    <Tooltip.Trigger delay={0}>Hover me</Tooltip.Trigger>
                    <Tooltip.Popup
                        positionerElement={
                            <Tooltip.PositionerPrimitive data-testid="tooltip-positioner" />
                        }
                    >
                        Tooltip content
                    </Tooltip.Popup>
                </Tooltip.Root>,
            );
            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            const positioner = rendered.getByTestId('tooltip-positioner');

            expect(positioner).toHaveStyle({ pointerEvents: 'none' });
        });

        it('should not apply pointer-events to positioner when disableHoverablePopup is false', async () => {
            const rendered = render(
                <Tooltip.Root disableHoverablePopup={false}>
                    <Tooltip.Trigger delay={0}>Hover me</Tooltip.Trigger>
                    <Tooltip.Popup
                        positionerElement={
                            <Tooltip.PositionerPrimitive data-testid="tooltip-positioner" />
                        }
                    >
                        Tooltip content
                    </Tooltip.Popup>
                </Tooltip.Root>,
            );
            const trigger = rendered.getByRole('button', { name: 'Hover me' });

            await userEvent.hover(trigger);

            const positioner = rendered.getByTestId('tooltip-positioner');

            expect(positioner).not.toHaveStyle({ pointerEvents: 'none' });
        });
    });
});
