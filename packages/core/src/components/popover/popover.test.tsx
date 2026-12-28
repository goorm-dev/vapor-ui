import type { ReactElement } from 'react';

import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Popover } from '.';

describe('Popover', () => {
    // Popover.Root is a context provider without a DOM element of its own, so it is left out.
    describe('Popover.Trigger', () => {
        describeConformance(<Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderInRoot,
        }));
    });

    describe('Popover.PortalPrimitive', () => {
        describeConformance(
            <Popover.PortalPrimitive>
                <Popover.PositionerPrimitive>
                    <Popover.PopupPrimitive>
                        <Popover.Title>{TITLE_TEXT}</Popover.Title>
                    </Popover.PopupPrimitive>
                </Popover.PositionerPrimitive>
            </Popover.PortalPrimitive>,
            () => ({ refInstanceof: HTMLDivElement, render: renderOpenRoot }),
        );
    });

    describe('Popover.PositionerPrimitive', () => {
        describeConformance(
            <Popover.PositionerPrimitive>
                <Popover.PopupPrimitive>
                    <Popover.Title>{TITLE_TEXT}</Popover.Title>
                </Popover.PopupPrimitive>
            </Popover.PositionerPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpenRoot(<Popover.PortalPrimitive>{node}</Popover.PortalPrimitive>),
            }),
        );
    });

    describe('Popover.PopupPrimitive', () => {
        describeConformance(
            <Popover.PopupPrimitive>
                <Popover.Title>{TITLE_TEXT}</Popover.Title>
            </Popover.PopupPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpenRoot(
                        <Popover.PortalPrimitive>
                            <Popover.PositionerPrimitive>{node}</Popover.PositionerPrimitive>
                        </Popover.PortalPrimitive>,
                    ),
            }),
        );
    });

    describe('Popover.Popup', () => {
        describeConformance(
            <Popover.Popup>
                <Popover.Title>{TITLE_TEXT}</Popover.Title>
            </Popover.Popup>,
            () => ({ refInstanceof: HTMLDivElement, render: renderOpenRoot }),
        );
    });

    describe('Popover.Title', () => {
        describeConformance(<Popover.Title>{TITLE_TEXT}</Popover.Title>, () => ({
            refInstanceof: HTMLHeadingElement,
            render: (node) => renderOpenRoot(<Popover.Popup>{node}</Popover.Popup>),
        }));
    });

    describe('Popover.Description', () => {
        describeConformance(<Popover.Description>{DESCRIPTION_TEXT}</Popover.Description>, () => ({
            refInstanceof: HTMLParagraphElement,
            render: renderInPopup,
        }));
    });

    describe('Popover.Close', () => {
        describeConformance(<Popover.Close>{CLOSE_TEXT}</Popover.Close>, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderInPopup,
        }));
    });
});

const TRIGGER_TEXT = 'Trigger';
const CLOSE_TEXT = 'Close';
const TITLE_TEXT = 'Popover Title';
const DESCRIPTION_TEXT = 'This is a description of the popover.';

const renderInRoot = (node: ReactElement) => render(<Popover.Root>{node}</Popover.Root>);

const renderOpenRoot = (node: ReactElement) =>
    render(
        <Popover.Root defaultOpen>
            <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
            {node}
        </Popover.Root>,
    );

const renderInPopup = (node: ReactElement) =>
    renderOpenRoot(
        <Popover.Popup>
            <Popover.Title>{TITLE_TEXT}</Popover.Title>
            {node}
        </Popover.Popup>,
    );
