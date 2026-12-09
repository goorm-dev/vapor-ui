import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Skeleton } from './skeleton';
import * as styles from './skeleton.css';

describe('Skeleton', () => {
    describeConformance(<Skeleton />, () => ({
        refInstanceof: HTMLDivElement,
    }));

    it('should have no a11y violations', async () => {
        const rendered = render(<Skeleton />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });

    describe('prop: aria-hidden', () => {
        it('should hide the skeleton from assistive technology by default', () => {
            render(<Skeleton data-testid="skeleton" />);

            expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-hidden', 'true');
        });

        it('should let a user override aria-hidden', () => {
            render(<Skeleton data-testid="skeleton" aria-hidden={false} />);

            expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-hidden', 'false');
        });
    });

    describe('prop: shape', () => {
        it('should render the square shape by default', () => {
            render(<Skeleton data-testid="skeleton" />);

            expect(screen.getByTestId('skeleton')).toHaveClass(styles.root({ shape: 'square' }));
        });
    });

    describe('prop: $css', () => {
        it('should apply width, height and animationDuration without leaking DOM attributes', () => {
            render(
                <Skeleton
                    data-testid="skeleton"
                    $css={{ width: '200px', height: '1.25rem', animationDuration: '1.2s' }}
                />,
            );
            const skeleton = screen.getByTestId('skeleton');
            const style = skeleton.getAttribute('style');

            expect(style).toMatch(/width[^:]*:\s*200px;/);
            expect(style).toMatch(/height[^:]*:\s*1\.25rem;/);
            expect(style).toMatch(/animationDuration[^:]*:\s*1\.2s;/);
            expect(skeleton).not.toHaveAttribute('$css');
            expect(skeleton).not.toHaveAttribute('width');
            expect(skeleton).not.toHaveAttribute('height');
            expect(skeleton).not.toHaveAttribute('animationDuration');
        });
    });
});
