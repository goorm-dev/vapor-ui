import type { ReactElement } from 'react';

import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Breadcrumb } from '.';

const BreadcrumbTest = (props: Breadcrumb.Root.Props) => {
    return (
        <Breadcrumb.Root {...props}>
            <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
            <Breadcrumb.Separator />
            <Breadcrumb.Ellipsis />
            <Breadcrumb.Separator />
            <Breadcrumb.Item href="products" current>
                Products
            </Breadcrumb.Item>
        </Breadcrumb.Root>
    );
};

describe('Breadcrumb', () => {
    const inRoot = (node: ReactElement) =>
        render(
            <Breadcrumb.Root>
                <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
                {node}
                <Breadcrumb.Item href="products" current>
                    Products
                </Breadcrumb.Item>
            </Breadcrumb.Root>,
        );
    const inItem = (node: ReactElement) =>
        render(
            <Breadcrumb.Root>
                <Breadcrumb.ItemPrimitive>{node}</Breadcrumb.ItemPrimitive>
            </Breadcrumb.Root>,
        );

    describe('conformance by part', () => {
        describe('Root', () => {
            describeConformance(
                <Breadcrumb.Root>
                    <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
                </Breadcrumb.Root>,
                () => ({ refInstanceof: HTMLElement }),
            );
        });

        describe('RootPrimitive', () => {
            describeConformance(
                <Breadcrumb.RootPrimitive>
                    <Breadcrumb.ListPrimitive>
                        <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
                    </Breadcrumb.ListPrimitive>
                </Breadcrumb.RootPrimitive>,
                () => ({ refInstanceof: HTMLElement }),
            );
        });

        describe('ListPrimitive', () => {
            describeConformance(
                <Breadcrumb.ListPrimitive>
                    <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
                </Breadcrumb.ListPrimitive>,
                () => ({
                    refInstanceof: HTMLOListElement,
                    render: (node) =>
                        render(<Breadcrumb.RootPrimitive>{node}</Breadcrumb.RootPrimitive>),
                }),
            );
        });

        describe('ItemPrimitive', () => {
            describeConformance(
                <Breadcrumb.ItemPrimitive>
                    <Breadcrumb.LinkPrimitive href="home">Home</Breadcrumb.LinkPrimitive>
                </Breadcrumb.ItemPrimitive>,
                () => ({
                    refInstanceof: HTMLLIElement,
                    render: (node) => render(<Breadcrumb.Root>{node}</Breadcrumb.Root>),
                }),
            );
        });

        describe('LinkPrimitive', () => {
            describeConformance(
                <Breadcrumb.LinkPrimitive href="home">Home</Breadcrumb.LinkPrimitive>,
                () => ({ refInstanceof: HTMLAnchorElement, render: inItem }),
            );
        });

        describe('Item', () => {
            describeConformance(<Breadcrumb.Item href="home">Home</Breadcrumb.Item>, () => ({
                refInstanceof: HTMLAnchorElement,
                render: (node) => render(<Breadcrumb.Root>{node}</Breadcrumb.Root>),
            }));
        });

        describe('Separator', () => {
            describeConformance(<Breadcrumb.Separator />, () => ({
                refInstanceof: HTMLLIElement,
                render: inRoot,
            }));
        });

        describe('EllipsisPrimitive', () => {
            describeConformance(<Breadcrumb.EllipsisPrimitive />, () => ({
                refInstanceof: HTMLSpanElement,
                render: inItem,
            }));
        });

        describe('Ellipsis', () => {
            describeConformance(<Breadcrumb.Ellipsis />, () => ({
                refInstanceof: HTMLSpanElement,
                render: inRoot,
            }));
        });
    });

    it('should have no a11y violations', async () => {
        const rendered = render(<BreadcrumbTest />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });

    it('should invoke the `onClick` handler when a link is clicked', async () => {
        const onClick = vi.fn();
        const rendered = render(
            <Breadcrumb.Root>
                <Breadcrumb.Item href="home" onClick={onClick}>
                    Home
                </Breadcrumb.Item>
            </Breadcrumb.Root>,
        );

        const link = rendered.getByRole('link', { name: 'Home' });

        await userEvent.click(link);

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(document.location.pathname).toBe('/home');
    });

    it('should support keyboard navigation', async () => {
        const onClick = vi.fn();
        render(
            <Breadcrumb.Root>
                <Breadcrumb.Item href="home">Home</Breadcrumb.Item>
                <Breadcrumb.Item href="away" onClick={onClick}>
                    Away
                </Breadcrumb.Item>
            </Breadcrumb.Root>,
        );

        await userEvent.tab();
        await userEvent.tab();
        await userEvent.keyboard('{Enter}');

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(document.location.pathname).toBe('/away');
    });

    describe('ARIA attributes', () => {
        it('should have the `aria-label` attribute on the root element', () => {
            const ARIA_LABEL = 'Breadcrumb Test';
            const rendered = render(<BreadcrumbTest aria-label={ARIA_LABEL} />);
            const root = rendered.getByRole('navigation');

            expect(root).toHaveAttribute('aria-label', ARIA_LABEL);
        });

        it('should have the `aria-current="page"` when the item is current', () => {
            const rendered = render(<BreadcrumbTest />);
            const currentItem = rendered.getByRole('link', { name: 'Products' });

            expect(currentItem).toHaveAttribute('aria-current', 'page');
        });
    });
});
