import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { TopBanner } from '.';
import { Button } from '../button';

describe('TopBanner', () => {
    describeConformance(<TopBanner.Root>Notice</TopBanner.Root>, () => ({
        refInstanceof: HTMLDivElement,
    }));

    describeConformance(<TopBanner.Icon />, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) => render(<TopBanner.Root>{node}</TopBanner.Root>),
    }));

    describeConformance(<TopBanner.Close />, () => ({
        refInstanceof: HTMLButtonElement,
        render: (node) => render(<TopBanner.Root>{node}</TopBanner.Root>),
    }));

    it('renders a <div> root with no role', () => {
        render(<TopBanner.Root data-testid="root">Notice</TopBanner.Root>);

        const root = screen.getByTestId('root');
        expect(root.tagName).toBe('DIV');
        expect(root).not.toHaveAttribute('role');
    });

    describe('colorPalette', () => {
        const classOf = (props: TopBanner.Root.Props) => {
            const { unmount } = render(<TopBanner.Root data-testid="root" {...props} />);
            const root = screen.getByTestId('root');
            const result = { className: root.className, attr: root.getAttribute('colorPalette') };
            unmount();

            return result;
        };

        it('defaults to primary', () => {
            expect(classOf({}).className).toBe(classOf({ colorPalette: 'primary' }).className);
        });

        it('gives primary, danger, and contrast distinct styles without leaking to the DOM', () => {
            const palettes = (['primary', 'danger', 'contrast'] as const).map((colorPalette) =>
                classOf({ colorPalette }),
            );

            expect(new Set(palettes.map((p) => p.className)).size).toBe(3);
            expect(palettes.map((p) => p.attr)).toEqual([null, null, null]);
        });
    });

    describe('Close', () => {
        it('renders a button labelled "Close banner" with a close icon', () => {
            render(
                <TopBanner.Root>
                    <TopBanner.Close />
                </TopBanner.Root>,
            );

            const button = screen.getByRole('button', { name: 'Close banner' });
            expect(button.querySelector('svg')).toBeInTheDocument();
        });

        it('falls back to "Close banner" when aria-label is undefined', () => {
            render(
                <TopBanner.Root>
                    <TopBanner.Close aria-label={undefined} />
                </TopBanner.Root>,
            );

            expect(screen.getByRole('button', { name: 'Close banner' })).toBeInTheDocument();
        });

        it('lets the label and icon be replaced', () => {
            render(
                <TopBanner.Root>
                    <TopBanner.Close aria-label="Dismiss notice">
                        <span data-testid="custom-icon" />
                    </TopBanner.Close>
                </TopBanner.Root>,
            );

            const button = screen.getByRole('button', { name: 'Dismiss notice' });
            expect(button).toContainElement(screen.getByTestId('custom-icon'));
            expect(button.querySelector('svg')).not.toBeInTheDocument();
        });

        it.each(['{Enter}', ' '])('calls onClick when %s is pressed', async (key) => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            render(
                <TopBanner.Root>
                    <TopBanner.Close onClick={onClick} />
                </TopBanner.Root>,
            );

            await user.tab();
            expect(screen.getByRole('button', { name: 'Close banner' })).toHaveFocus();
            await user.keyboard(key);

            expect(onClick).toHaveBeenCalledOnce();
        });

        it('closes when the consumer stops rendering the banner', async () => {
            const user = userEvent.setup();
            const Banner = () => {
                const [open, setOpen] = useState(true);

                return open ? (
                    <TopBanner.Root data-testid="root">
                        Notice
                        <TopBanner.Close onClick={() => setOpen(false)} />
                    </TopBanner.Root>
                ) : null;
            };
            render(<Banner />);

            await user.click(screen.getByRole('button', { name: 'Close banner' }));

            expect(screen.queryByTestId('root')).not.toBeInTheDocument();
        });
    });

    it('has no a11y violations with every part and an action button', async () => {
        const { container } = render(
            <TopBanner.Root>
                <TopBanner.Icon>
                    <svg aria-hidden="true" />
                </TopBanner.Icon>
                <span>Scheduled maintenance tonight</span>
                <Button colorPalette="secondary">Learn more</Button>
                <TopBanner.Close />
            </TopBanner.Root>,
        );

        expect(await axe(container)).toHaveNoViolations();
    });
});
