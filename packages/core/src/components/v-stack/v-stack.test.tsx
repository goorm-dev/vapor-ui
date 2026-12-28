import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { VStack } from './v-stack';

describe('VStack', () => {
    describeConformance(<VStack>Content</VStack>, () => ({
        refInstanceof: HTMLDivElement,
    }));
    describe('prop: $css', () => {
        it('should let a user flexDirection override the internal direction', () => {
            const { container } = render(<VStack $css={{ flexDirection: 'row' }} />);

            expect((container.firstElementChild as HTMLElement).getAttribute('style')).toMatch(
                /flexDirection[^:]*:\s*row;/,
            );
        });

        it('should keep the column direction when $css sets an unrelated key', () => {
            const { container } = render(<VStack $css={{ zIndex: 7 }} />);
            const style = (container.firstElementChild as HTMLElement).getAttribute('style');

            expect(style).toMatch(/flexDirection[^:]*:\s*column;/);
            expect(style).toMatch(/zIndex[^:]*:\s*7;/);
        });

        it('should keep the reversed direction when reverse is passed with $css', () => {
            const { container } = render(<VStack reverse $css={{ gap: '$100' }} />);

            expect((container.firstElementChild as HTMLElement).getAttribute('style')).toMatch(
                /flexDirection[^:]*:\s*column-reverse;/,
            );
        });
    });
});
