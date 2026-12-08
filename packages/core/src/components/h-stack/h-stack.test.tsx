import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { HStack } from './h-stack';

describe('HStack', () => {
    describeConformance(<HStack>Content</HStack>, () => ({
        refInstanceof: HTMLDivElement,
    }));
    describe('prop: $css', () => {
        it('should let a user flexDirection override the internal direction', () => {
            const { container } = render(<HStack $css={{ flexDirection: 'column' }} />);

            expect((container.firstElementChild as HTMLElement).getAttribute('style')).toMatch(
                /flexDirection[^:]*:\s*column;/,
            );
        });

        it('should keep the row direction when $css sets an unrelated key', () => {
            const { container } = render(<HStack $css={{ zIndex: 7 }} />);
            const style = (container.firstElementChild as HTMLElement).getAttribute('style');

            expect(style).toMatch(/flexDirection[^:]*:\s*row;/);
            expect(style).toMatch(/zIndex[^:]*:\s*7;/);
        });

        it('should keep the reversed direction when reverse is passed with $css', () => {
            const { container } = render(<HStack reverse $css={{ gap: '$100' }} />);

            expect((container.firstElementChild as HTMLElement).getAttribute('style')).toMatch(
                /flexDirection[^:]*:\s*row-reverse;/,
            );
        });
    });
});
