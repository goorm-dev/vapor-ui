import type { ReactElement } from 'react';

import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Tabs } from '.';

const TabA = <Tabs.Button value="a">Tab A</Tabs.Button>;
const PanelA = <Tabs.Panel value="a">Panel A</Tabs.Panel>;

const renderInList = (node: ReactElement) =>
    render(
        <Tabs.Root defaultValue="a">
            <Tabs.ListPrimitive>
                {TabA}
                {node}
            </Tabs.ListPrimitive>
            {PanelA}
        </Tabs.Root>,
    );

describe('Tabs', () => {
    describeConformance(
        <Tabs.Root defaultValue="a">
            <Tabs.List>{TabA}</Tabs.List>
            {PanelA}
        </Tabs.Root>,
        () => ({ refInstanceof: HTMLDivElement }),
    );
    describeConformance(<Tabs.ListPrimitive>{TabA}</Tabs.ListPrimitive>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            render(
                <Tabs.Root defaultValue="a">
                    {node}
                    {PanelA}
                </Tabs.Root>,
            ),
    }));
    describeConformance(<Tabs.List>{TabA}</Tabs.List>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            render(
                <Tabs.Root defaultValue="a">
                    {node}
                    {PanelA}
                </Tabs.Root>,
            ),
    }));
    describeConformance(<Tabs.Button value="b">Tab B</Tabs.Button>, () => ({
        refInstanceof: HTMLElement,
        render: (node) =>
            render(
                <Tabs.Root defaultValue="a">
                    <Tabs.ListPrimitive>
                        {TabA}
                        {node}
                    </Tabs.ListPrimitive>
                    {PanelA}
                    <Tabs.Panel value="b">Panel B</Tabs.Panel>
                </Tabs.Root>,
            ),
    }));
    describeConformance(<Tabs.IndicatorPrimitive />, () => ({
        refInstanceof: HTMLSpanElement,
        render: renderInList,
    }));
    describeConformance(<Tabs.Panel value="a">Panel A</Tabs.Panel>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            render(
                <Tabs.Root defaultValue="a">
                    <Tabs.ListPrimitive>{TabA}</Tabs.ListPrimitive>
                    {node}
                </Tabs.Root>,
            ),
    }));
});
