import type { ReactElement, ReactNode } from 'react';

import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { MultiSelect } from './index';

const ITEMS = [
    { label: 'Apple', value: 'apple' },
    { label: 'Banana', value: 'banana' },
];

const Root = ({ children, open = true }: { children: ReactNode; open?: boolean }) => (
    <MultiSelect.Root defaultOpen={open} items={ITEMS} defaultValue={['apple']}>
        {children}
    </MultiSelect.Root>
);

const Options = () => (
    <>
        <MultiSelect.Item value="apple">Apple</MultiSelect.Item>
        <MultiSelect.Item value="banana">Banana</MultiSelect.Item>
    </>
);

const renderClosed = (node: ReactElement) => render(<Root open={false}>{node}</Root>);

const renderInTrigger = (node: ReactElement) =>
    render(
        <Root open={false}>
            <MultiSelect.TriggerPrimitive aria-label="Fruit">{node}</MultiSelect.TriggerPrimitive>
        </Root>,
    );

const renderOpen = (node: ReactElement) =>
    render(
        <Root>
            <MultiSelect.Trigger aria-label="Fruit" />
            {node}
        </Root>,
    );

const renderInPopup = (node: ReactElement) =>
    renderOpen(<MultiSelect.Popup>{node}</MultiSelect.Popup>);

const renderInItem = (node: ReactElement) =>
    renderInPopup(<MultiSelect.ItemPrimitive value="apple">Apple{node}</MultiSelect.ItemPrimitive>);

const renderInGroup = (node: ReactElement) =>
    renderInPopup(
        <MultiSelect.Group>
            {node}
            <MultiSelect.Item value="apple">Apple</MultiSelect.Item>
        </MultiSelect.Group>,
    );

describe('MultiSelect', () => {
    describe('MultiSelect.Trigger', () => {
        describeConformance(<MultiSelect.Trigger aria-label="Fruit" />, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderClosed,
        }));
    });

    describe('MultiSelect.TriggerPrimitive', () => {
        describeConformance(<MultiSelect.TriggerPrimitive aria-label="Fruit" />, () => ({
            refInstanceof: HTMLButtonElement,
            render: renderClosed,
        }));
    });

    describe('MultiSelect.ValuePrimitive', () => {
        describeConformance(<MultiSelect.ValuePrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('MultiSelect.PlaceholderPrimitive', () => {
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- conformance test for the deprecated part until it is removed (VAPOR-408)
        describeConformance(<MultiSelect.PlaceholderPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('MultiSelect.TriggerIconPrimitive', () => {
        describeConformance(<MultiSelect.TriggerIconPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInTrigger,
        }));
    });

    describe('MultiSelect.PortalPrimitive', () => {
        describeConformance(
            <MultiSelect.PortalPrimitive>
                <MultiSelect.PositionerPrimitive>
                    <MultiSelect.PopupPrimitive>
                        <Options />
                    </MultiSelect.PopupPrimitive>
                </MultiSelect.PositionerPrimitive>
            </MultiSelect.PortalPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderOpen,
            }),
        );
    });

    describe('MultiSelect.PositionerPrimitive', () => {
        describeConformance(
            <MultiSelect.PositionerPrimitive>
                <MultiSelect.PopupPrimitive>
                    <Options />
                </MultiSelect.PopupPrimitive>
            </MultiSelect.PositionerPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpen(<MultiSelect.PortalPrimitive>{node}</MultiSelect.PortalPrimitive>),
            }),
        );
    });

    describe('MultiSelect.PopupPrimitive', () => {
        describeConformance(
            <MultiSelect.PopupPrimitive>
                <Options />
            </MultiSelect.PopupPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: (node) =>
                    renderOpen(
                        <MultiSelect.PortalPrimitive>
                            <MultiSelect.PositionerPrimitive>
                                {node}
                            </MultiSelect.PositionerPrimitive>
                        </MultiSelect.PortalPrimitive>,
                    ),
            }),
        );
    });

    describe('MultiSelect.Popup', () => {
        describeConformance(
            <MultiSelect.Popup>
                <Options />
            </MultiSelect.Popup>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderOpen,
            }),
        );
    });

    describe('MultiSelect.ItemPrimitive', () => {
        describeConformance(
            <MultiSelect.ItemPrimitive value="apple">Apple</MultiSelect.ItemPrimitive>,
            () => ({
                refInstanceof: HTMLDivElement,
                render: renderInPopup,
            }),
        );
    });

    describe('MultiSelect.ItemIndicatorPrimitive', () => {
        describeConformance(<MultiSelect.ItemIndicatorPrimitive />, () => ({
            refInstanceof: HTMLSpanElement,
            render: renderInItem,
        }));
    });

    describe('MultiSelect.Item', () => {
        describeConformance(<MultiSelect.Item value="apple">Apple</MultiSelect.Item>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    describe('MultiSelect.Group', () => {
        describeConformance(
            <MultiSelect.Group>
                <MultiSelect.GroupLabel>Fruits</MultiSelect.GroupLabel>
                <Options />
            </MultiSelect.Group>,
            () => ({ refInstanceof: HTMLDivElement, render: renderInPopup }),
        );
    });

    describe('MultiSelect.GroupLabel', () => {
        describeConformance(<MultiSelect.GroupLabel>Fruits</MultiSelect.GroupLabel>, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInGroup,
        }));
    });

    describe('MultiSelect.Separator', () => {
        describeConformance(<MultiSelect.Separator />, () => ({
            refInstanceof: HTMLDivElement,
            render: renderInPopup,
        }));
    });

    // MultiSelect.Root renders no DOM element of its own.
});
