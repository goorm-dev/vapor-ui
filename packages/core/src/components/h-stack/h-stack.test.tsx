import { cleanup, render } from '@testing-library/react';

import { HStack } from './h-stack';

// happy-dom cannot compute styles, so read the value that $css writes to the inline flexDirection variable.
const renderedFlexDirection = (element: Element) =>
    element.getAttribute('style')?.match(/--flexDirection[^:]*:\s*([^;]+)/)?.[1];

describe('HStack', () => {
    afterEach(cleanup);

    it('keeps the reversed direction when $css is also passed', () => {
        const { container } = render(<HStack reverse $css={{ gap: '$100' }} />);

        expect(renderedFlexDirection(container.firstElementChild!)).toBe('row-reverse');
    });

    it('lets an explicit $css flexDirection win over the default direction', () => {
        const { container } = render(<HStack $css={{ flexDirection: 'column' }} />);

        expect(renderedFlexDirection(container.firstElementChild!)).toBe('column');
    });
});
