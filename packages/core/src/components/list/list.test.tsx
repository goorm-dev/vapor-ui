import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { List } from '.';

describe('List', () => {
    describe('Root', () => {
        describeConformance(
            <List.Root>
                <List.Item>Item</List.Item>
            </List.Root>,
            () => ({ refInstanceof: HTMLUListElement }),
        );
    });

    describe('Item', () => {
        describeConformance(<List.Item>Item</List.Item>, () => ({
            refInstanceof: HTMLLIElement,
            render: (node) => render(<List.Root>{node}</List.Root>),
        }));
    });

    it('renders a <ul> root with <li> items by default', () => {
        render(
            <List.Root>
                <List.Item>Item 1</List.Item>
            </List.Root>,
        );

        expect(screen.getByRole('list').tagName).toBe('UL');
        expect(screen.getByRole('listitem').tagName).toBe('LI');
    });

    describe('list semantics', () => {
        // Safari VoiceOver drops the list role from a list with `list-style: none`.
        it('keeps an explicit role="list" on the root', () => {
            render(<List.Root data-testid="root" />);

            expect(screen.getByTestId('root')).toHaveAttribute('role', 'list');
        });

        it('lets the role be overridden', () => {
            render(<List.Root data-testid="root" role={undefined} />);

            expect(screen.getByTestId('root')).not.toHaveAttribute('role');
        });

        it('renders an ordered list with render={<ol />} and no axe violations', async () => {
            const { container } = render(
                <List.Root render={<ol />}>
                    <List.Item>First</List.Item>
                    <List.Item>Second</List.Item>
                </List.Root>,
            );

            expect(screen.getByRole('list').tagName).toBe('OL');
            expect(screen.getAllByRole('listitem')).toHaveLength(2);
            expect(await axe(container)).toHaveNoViolations();
        });
    });
});
