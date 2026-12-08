import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Spinner } from './spinner';

describe('Spinner', () => {
    describeConformance(<Spinner />, () => ({ refInstanceof: HTMLSpanElement }));

    it('should have no a11y violations', async () => {
        const rendered = render(<Spinner />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });

    it('should expose role="status" with the default accessible name', () => {
        render(<Spinner />);

        expect(screen.getByRole('status')).toHaveAccessibleName('Loading');
    });

    it('should allow overriding the accessible name', () => {
        render(<Spinner aria-label="검색 결과 불러오는 중" />);

        expect(screen.getByRole('status')).toHaveAccessibleName('검색 결과 불러오는 중');
    });

    it('should hide the decorative svg from assistive technology', () => {
        const { container } = render(<Spinner />);

        expect(container.querySelector('svg')).toHaveAttribute('aria-hidden');
    });

    it('should apply a string className', () => {
        render(<Spinner className="custom" />);

        expect(screen.getByRole('status')).toHaveClass('custom');
    });

    it('should apply a function className', () => {
        render(<Spinner className={() => 'custom'} />);

        expect(screen.getByRole('status')).toHaveClass('custom');
    });
});
