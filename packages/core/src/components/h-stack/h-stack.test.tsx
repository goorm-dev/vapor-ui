import { cleanup, render } from '@testing-library/react';

import { HStack } from './h-stack';

const inlineFlexDirectionVar = (element: Element) =>
    element.getAttribute('style')?.match(/--flexDirection[^:]*:\s*([^;]+)/)?.[1];

describe('HStack', () => {
    afterEach(cleanup);

    it('keeps the reversed direction when $css is also passed', () => {
        const { container } = render(<HStack reverse $css={{ gap: '$100' }} />);

        expect(inlineFlexDirectionVar(container.firstElementChild!)).toBe('row-reverse');
    });

    it('lets an explicit $css flexDirection win over the default direction', () => {
        const { container } = render(<HStack $css={{ flexDirection: 'column' }} />);

        expect(inlineFlexDirectionVar(container.firstElementChild!)).toBe('column');
    });
});
