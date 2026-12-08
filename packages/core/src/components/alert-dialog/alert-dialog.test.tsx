import type { ReactElement } from 'react';

import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { describeConformance } from '~/test-utils/describe-conformance';

import { AlertDialog } from '.';

describe('AlertDialog', () => {
    afterEach(cleanup);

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

    it('opens when the trigger is clicked', async () => {
        const rendered = render(<AlertDialogTest />);

        await userEvent.click(rendered.getByText(TRIGGER_TEXT));

        expect(rendered.getByRole('alertdialog')).toBeInTheDocument();
    });

    it('closes when the close button is clicked', async () => {
        const rendered = render(<AlertDialogTest defaultOpen />);
        const popup = rendered.getByRole('alertdialog');

        await userEvent.click(rendered.getByText(CLOSE_TEXT));

        expect(popup).not.toBeInTheDocument();
    });

    it('closes when the escape key is pressed', async () => {
        const rendered = render(<AlertDialogTest defaultOpen />);
        const popup = rendered.getByRole('alertdialog');

        await userEvent.keyboard('{Escape}');

        expect(popup).not.toBeInTheDocument();
    });

    it('stays open when the overlay is clicked', async () => {
        const rendered = render(<AlertDialogTest defaultOpen />);

        await userEvent.click(rendered.getByTestId(OVERLAY_TEXT));

        expect(rendered.getByRole('alertdialog')).toBeInTheDocument();
    });

    it('calls onOpenChange and keeps the controlled open state', async () => {
        const onOpenChange = vi.fn();
        const rendered = render(<AlertDialogTest open onOpenChange={onOpenChange} />);

        await userEvent.click(rendered.getByText(CLOSE_TEXT));

        expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
        expect(rendered.getByRole('alertdialog')).toBeInTheDocument();
    });
});

const TRIGGER_TEXT = 'Trigger';
const CLOSE_TEXT = 'Close';
const TITLE_TEXT = 'Alert Dialog Title';
const DESCRIPTION_TEXT = 'This is a description of the alert dialog.';
const OVERLAY_TEXT = 'Overlay';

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

const AlertDialogTest = (props: AlertDialog.Root.Props) => (
    <AlertDialog.Root {...props}>
        <AlertDialog.Trigger>{TRIGGER_TEXT}</AlertDialog.Trigger>
        <AlertDialog.PortalPrimitive>
            <AlertDialog.OverlayPrimitive data-testid={OVERLAY_TEXT} />
            <AlertDialog.PopupPrimitive>
                <AlertDialog.Title>{TITLE_TEXT}</AlertDialog.Title>
                <AlertDialog.Description>{DESCRIPTION_TEXT}</AlertDialog.Description>
                <AlertDialog.Close>{CLOSE_TEXT}</AlertDialog.Close>
            </AlertDialog.PopupPrimitive>
        </AlertDialog.PortalPrimitive>
    </AlertDialog.Root>
);
