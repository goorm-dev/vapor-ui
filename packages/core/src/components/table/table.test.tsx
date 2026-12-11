import type { ReactElement } from 'react';

import { render } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Table } from '.';

describe('<Table.Root />', () => {
    const inTable = (node: ReactElement) =>
        render(
            <Table.Root>
                <Table.Body>{node}</Table.Body>
            </Table.Root>,
        );
    const inRow = (node: ReactElement) => inTable(<Table.Row>{node}</Table.Row>);

    describe('conformance by part', () => {
        describe('Root', () => {
            describeConformance(
                <Table.Root>
                    <Table.Header>
                        <Table.Row>
                            <Table.Heading>Heading</Table.Heading>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        <Table.Row>
                            <Table.Cell>Cell</Table.Cell>
                        </Table.Row>
                    </Table.Body>
                </Table.Root>,
                () => ({ refInstanceof: HTMLTableElement }),
            );
        });

        describe('Header', () => {
            describeConformance(
                <Table.Header>
                    <Table.Row>
                        <Table.Heading>Heading</Table.Heading>
                    </Table.Row>
                </Table.Header>,
                () => ({
                    refInstanceof: HTMLTableSectionElement,
                    render: (node) => render(<Table.Root>{node}</Table.Root>),
                }),
            );
        });

        describe('Body', () => {
            describeConformance(
                <Table.Body>
                    <Table.Row>
                        <Table.Cell>Cell</Table.Cell>
                    </Table.Row>
                </Table.Body>,
                () => ({
                    refInstanceof: HTMLTableSectionElement,
                    render: (node) => render(<Table.Root>{node}</Table.Root>),
                }),
            );
        });

        describe('Footer', () => {
            describeConformance(
                <Table.Footer>
                    <Table.Row>
                        <Table.Cell>Total</Table.Cell>
                    </Table.Row>
                </Table.Footer>,
                () => ({
                    refInstanceof: HTMLTableSectionElement,
                    render: (node) => render(<Table.Root>{node}</Table.Root>),
                }),
            );
        });

        describe('Row', () => {
            describeConformance(
                <Table.Row>
                    <Table.Cell>Cell</Table.Cell>
                </Table.Row>,
                () => ({ refInstanceof: HTMLTableRowElement, render: inTable }),
            );
        });

        describe('Heading', () => {
            describeConformance(<Table.Heading>Heading</Table.Heading>, () => ({
                refInstanceof: HTMLTableCellElement,
                render: (node) =>
                    render(
                        <Table.Root>
                            <Table.Header>
                                <Table.Row>{node}</Table.Row>
                            </Table.Header>
                        </Table.Root>,
                    ),
            }));
        });

        describe('Cell', () => {
            describeConformance(<Table.Cell>Cell</Table.Cell>, () => ({
                refInstanceof: HTMLTableCellElement,
                render: inRow,
            }));
        });

        describe('ColumnGroup', () => {
            describeConformance(
                <Table.ColumnGroup>
                    <Table.Column />
                </Table.ColumnGroup>,
                () => ({
                    refInstanceof: HTMLTableColElement,
                    render: (node) =>
                        render(
                            <Table.Root>
                                {node}
                                <Table.Body>
                                    <Table.Row>
                                        <Table.Cell>Cell</Table.Cell>
                                    </Table.Row>
                                </Table.Body>
                            </Table.Root>,
                        ),
                }),
            );
        });

        describe('Column', () => {
            describeConformance(<Table.Column />, () => ({
                refInstanceof: HTMLTableColElement,
                render: (node) =>
                    render(
                        <Table.Root>
                            <Table.ColumnGroup>{node}</Table.ColumnGroup>
                            <Table.Body>
                                <Table.Row>
                                    <Table.Cell>Cell</Table.Cell>
                                </Table.Row>
                            </Table.Body>
                        </Table.Root>,
                    ),
            }));
        });
    });

    it('should have no accessibility violations', async () => {
        const rendered = render(
            <Table.Root>
                <Table.ColumnGroup>
                    <Table.Column $css={{ width: '50%' }} />
                    <Table.Column $css={{ width: '30%' }} />
                    <Table.Column $css={{ width: '20%' }} />
                </Table.ColumnGroup>
                <Table.Header>
                    <Table.Row>
                        <Table.Heading>Header 1</Table.Heading>
                        <Table.Heading>Header 2</Table.Heading>
                        <Table.Heading>Header 3</Table.Heading>
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    <Table.Row>
                        <Table.Cell>Row 1</Table.Cell>
                        <Table.Cell>Row 2</Table.Cell>
                        <Table.Cell>Row 3</Table.Cell>
                    </Table.Row>
                </Table.Body>
            </Table.Root>,
        );

        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });
});
