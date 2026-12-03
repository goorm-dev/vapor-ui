import type { ReactElement } from 'react';

import { cleanup, render } from '@testing-library/react';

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
});
