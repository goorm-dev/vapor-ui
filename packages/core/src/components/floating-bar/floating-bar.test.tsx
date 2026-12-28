import type { ReactElement } from 'react';

import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { describeConformance } from '~/test-utils/describe-conformance';

import { FloatingBar } from '.';

const renderInRoot = (node: ReactElement) =>
    render(
        <FloatingBar.Root defaultOpen>
            <FloatingBar.Trigger>Open bar</FloatingBar.Trigger>
            {node}
        </FloatingBar.Root>,
    );

const renderInPositioner = (node: ReactElement) =>
    renderInRoot(
        <FloatingBar.PortalPrimitive>
            <FloatingBar.PositionerPrimitive>{node}</FloatingBar.PositionerPrimitive>
        </FloatingBar.PortalPrimitive>,
    );

describe('FloatingBar', () => {
    afterEach(cleanup);

    // FloatingBar.Root is a context provider without a DOM element of its own, so it is left out.

    describeConformance(<FloatingBar.Trigger>Open bar</FloatingBar.Trigger>, () => ({
        refInstanceof: HTMLButtonElement,
        render: (node) =>
            render(
                <FloatingBar.Root>
                    {node}
                    <FloatingBar.Popup aria-label="Actions">Actions</FloatingBar.Popup>
                </FloatingBar.Root>,
            ),
    }));

    describeConformance(<FloatingBar.Close>Close</FloatingBar.Close>, () => ({
        refInstanceof: HTMLButtonElement,
        render: (node) =>
            renderInRoot(<FloatingBar.Popup aria-label="Actions">{node}</FloatingBar.Popup>),
    }));

    describeConformance(
        <FloatingBar.PortalPrimitive>
            <FloatingBar.PositionerPrimitive>
                <FloatingBar.PopupPrimitive aria-label="Actions">
                    Actions
                </FloatingBar.PopupPrimitive>
            </FloatingBar.PositionerPrimitive>
        </FloatingBar.PortalPrimitive>,
        () => ({ refInstanceof: HTMLDivElement, render: renderInRoot }),
    );

    describeConformance(
        <FloatingBar.PositionerPrimitive>
            <FloatingBar.PopupPrimitive aria-label="Actions">Actions</FloatingBar.PopupPrimitive>
        </FloatingBar.PositionerPrimitive>,
        () => ({
            refInstanceof: HTMLDivElement,
            render: (node) =>
                renderInRoot(<FloatingBar.PortalPrimitive>{node}</FloatingBar.PortalPrimitive>),
        }),
    );

    describeConformance(
        <FloatingBar.PopupPrimitive aria-label="Actions">Actions</FloatingBar.PopupPrimitive>,
        () => ({ refInstanceof: HTMLDivElement, render: renderInPositioner }),
    );

    describeConformance(
        <FloatingBar.Popup aria-label="Actions">Actions</FloatingBar.Popup>,
        () => ({ refInstanceof: HTMLDivElement, render: renderInRoot }),
    );

    it('opens when the trigger is clicked', async () => {
        const rendered = render(<FloatingBarTest />);

        await userEvent.click(rendered.getByText('Open bar'));

        expect(rendered.getByText('Close')).toBeInTheDocument();
    });

    it('closes when the close button is clicked', async () => {
        const rendered = render(<FloatingBarTest defaultOpen />);
        const close = rendered.getByText('Close');

        await userEvent.click(close);

        expect(close).not.toBeInTheDocument();
    });

    it('closes when the escape key is pressed', async () => {
        const rendered = render(<FloatingBarTest defaultOpen />);
        const close = rendered.getByText('Close');

        await userEvent.keyboard('{Escape}');

        expect(close).not.toBeInTheDocument();
    });

    it('calls onOpenChange and keeps the controlled open state', async () => {
        const onOpenChange = vi.fn();
        const rendered = render(<FloatingBarTest open onOpenChange={onOpenChange} />);

        await userEvent.click(rendered.getByText('Close'));

        expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
        expect(rendered.getByText('Close')).toBeInTheDocument();
    });
});

const FloatingBarTest = (props: FloatingBar.Root.Props) => (
    <FloatingBar.Root {...props}>
        <FloatingBar.Trigger>Open bar</FloatingBar.Trigger>
        <FloatingBar.Popup aria-label="Actions">
            <FloatingBar.Close>Close</FloatingBar.Close>
        </FloatingBar.Popup>
    </FloatingBar.Root>
);
