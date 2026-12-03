import type { ReactElement } from 'react';

import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { AlertDialog } from '.';

describe('AlertDialog', () => {
    // AlertDialog.Root is a context provider without a DOM element of its own, so it is left out.
    describe('AlertDialog.Trigger', () => {
        describeConformance(<AlertDialog.Trigger>{TRIGGER_TEXT}</AlertDialog.Trigger>, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderInRoot,
        }));
    });

    describe('AlertDialog.PortalPrimitive', () => {
        describeConformance(
            <AlertDialog.PortalPrimitive>
                <AlertDialog.PopupPrimitive>
                    <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
                </AlertDialog.PopupPrimitive>
            </AlertDialog.PortalPrimitive>,
            () => ({ refInstanceof: HTMLDivElement, render: renderOpenRoot }),
        );
    });

    describe('AlertDialog.OverlayPrimitive', () => {
        describeConformance(<AlertDialog.OverlayPrimitive />, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPortal,
        }));
    });

    describe('AlertDialog.PopupPrimitive', () => {
        describeConformance(
            <AlertDialog.PopupPrimitive>
                <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
            </AlertDialog.PopupPrimitive>,
            () => ({ refInstanceof: HTMLDivElement, render: renderInPortal }),
        );
    });

    describe('AlertDialog.Popup', () => {
        describeConformance(
            <AlertDialog.Popup>
                <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
            </AlertDialog.Popup>,
            () => ({ refInstanceof: HTMLDivElement, render: renderOpenRoot }),
        );
    });

    describe('AlertDialog.Title', () => {
        describeConformance(<AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>, () => ({
            refInstanceof: HTMLHeadingElement,
            render: renderInPopupWithoutTitle,
        }));
    });

    describe('AlertDialog.Description', () => {
        describeConformance(
            <AlertDialog.Description>{DESCRIPTION_TEXT}</AlertDialog.Description>,
            () => ({
                refInstanceof: HTMLParagraphElement,
                render: renderInPopup,
            }),
        );
    });

    describe('AlertDialog.Close', () => {
        describeConformance(<AlertDialog.Close>{CLOSE_TEXT}</AlertDialog.Close>, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderInPopup,
        }));
    });

    describe('AlertDialog.Header', () => {
        describeConformance(<AlertDialog.Header>{TITLE_TEXT}</AlertDialog.Header>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    describe('AlertDialog.Body', () => {
        describeConformance(<AlertDialog.Body>{DESCRIPTION_TEXT}</AlertDialog.Body>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    describe('AlertDialog.Footer', () => {
        describeConformance(<AlertDialog.Footer>{CLOSE_TEXT}</AlertDialog.Footer>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });
});

const TRIGGER_TEXT = 'Trigger';
const CLOSE_TEXT = 'Close';
const TITLE_TEXT = 'Alert Dialog Title';
const DESCRIPTION_TEXT = 'This is a description of the alert dialog.';

const renderInRoot = (node: ReactElement) => render(<AlertDialog.Root>{node}</AlertDialog.Root>);

const renderOpenRoot = (node: ReactElement) =>
    render(<AlertDialog.Root defaultOpen>{node}</AlertDialog.Root>);

const renderInPortal = (node: ReactElement) =>
    renderOpenRoot(
        <AlertDialog.PortalPrimitive>
            {node}
            <AlertDialog.PopupPrimitive>
                <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
            </AlertDialog.PopupPrimitive>
        </AlertDialog.PortalPrimitive>,
    );

const renderInPopupWithoutTitle = (node: ReactElement) =>
    renderOpenRoot(<AlertDialog.Popup>{node}</AlertDialog.Popup>);

const renderInPopup = (node: ReactElement) =>
    renderOpenRoot(
        <AlertDialog.Popup>
            <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
            {node}
        </AlertDialog.Popup>,
    );
