import type { ReactElement, ReactNode } from 'react';

import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Select } from './index';

const ITEMS = [
    { label: 'Apple', value: 'apple' },
    { label: 'Banana', value: 'banana' },
];

const Root = ({ children, open = true }: { children: ReactNode; open?: boolean }) => (
    <Select.Root defaultOpen={open} items={ITEMS} defaultValue={'apple'}>
        {children}
    </Select.Root>
);

const Options = () => (
    <>
        <Select.Item value="apple">Apple</Select.Item>
        <Select.Item value="banana">Banana</Select.Item>
    </>
);

const renderClosed = (node: ReactElement) => render(<Root open={false}>{node}</Root>);

const renderInTrigger = (node: ReactElement) =>
    render(
        <Root open={false}>
            <Select.TriggerPrimitive aria-label="Fruit">{node}</Select.TriggerPrimitive>
        </Root>,
    );

const renderOpen = (node: ReactElement) =>
    render(
        <Root>
            <Select.Trigger aria-label="Fruit" />
            {node}
        </Root>,
    );

const renderInPopup = (node: ReactElement) => renderOpen(<Select.Popup>{node}</Select.Popup>);

const renderInItem = (node: ReactElement) =>
    renderInPopup(<Select.ItemPrimitive value="apple">Apple{node}</Select.ItemPrimitive>);

const renderInGroup = (node: ReactElement) =>
    renderInPopup(
        <Select.Group>
            {node}
            <Select.Item value="apple">Apple</Select.Item>
        </Select.Group>,
    );

describe('Select', () => {
    describe('Select.Trigger', () => {
        describeConformance(<Select.Trigger aria-label="Fruit" />, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderClosed,
        }));
    });

    describe('Select.TriggerPrimitive', () => {
        describeConformance(<Select.TriggerPrimitive aria-label="Fruit" />, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderClosed,
        }));
    });

    describe('Select.ValuePrimitive', () => {
        describeConformance(<Select.ValuePrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('Select.PlaceholderPrimitive', () => {
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- conformance test for the deprecated part until it is removed (VAPOR-408)
        describeConformance(<Select.PlaceholderPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('Select.TriggerIconPrimitive', () => {
        describeConformance(<Select.TriggerIconPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('Select.PortalPrimitive', () => {
        describeConformance(
            <Select.PortalPrimitive>
                <Select.PositionerPrimitive>
                    <Select.PopupPrimitive>
                        <Options />
                    </Select.PopupPrimitive>
                </Select.PositionerPrimitive>
            </Select.PortalPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderOpen,
            }),
        );
    });

    describe('Select.PositionerPrimitive', () => {
        describeConformance(
            <Select.PositionerPrimitive>
                <Select.PopupPrimitive>
                    <Options />
                </Select.PopupPrimitive>
            </Select.PositionerPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpen(<Select.PortalPrimitive>{node}</Select.PortalPrimitive>),
            }),
        );
    });

    describe('Select.PopupPrimitive', () => {
        describeConformance(
            <Select.PopupPrimitive>
                <Options />
            </Select.PopupPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpen(
                        <Select.PortalPrimitive>
                            <Select.PositionerPrimitive>{node}</Select.PositionerPrimitive>
                        </Select.PortalPrimitive>,
                    ),
            }),
        );
    });

    describe('Select.Popup', () => {
        describeConformance(
            <Select.Popup>
                <Options />
            </Select.Popup>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderOpen,
            }),
        );
    });

    describe('Select.ItemPrimitive', () => {
        describeConformance(
            <Select.ItemPrimitive value="apple">Apple</Select.ItemPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderInPopup,
            }),
        );
    });

    describe('Select.ItemIndicatorPrimitive', () => {
        describeConformance(<Select.ItemIndicatorPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInItem,
        }));
    });

    describe('Select.Item', () => {
        describeConformance(<Select.Item value="apple">Apple</Select.Item>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    describe('Select.Group', () => {
        describeConformance(
            <Select.Group>
                <Select.GroupLabel>Fruits</Select.GroupLabel>
                <Options />
            </Select.Group>,
            () => ({ refInstanceof: HTMLDivElement, render: renderInPopup }),
        );
    });

    describe('Select.GroupLabel', () => {
        describeConformance(<Select.GroupLabel>Fruits</Select.GroupLabel>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInGroup,
        }));
    });

    describe('Select.Separator', () => {
        describeConformance(<Select.Separator />, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    // Select.Root renders no DOM element of its own.
});
