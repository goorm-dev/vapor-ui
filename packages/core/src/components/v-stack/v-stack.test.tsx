import { cleanup, render } from '@testing-library/react';

import { VStack } from './v-stack';

// happy-dom cannot compute styles, so read the value that $css writes to the inline flexDirection variable.
const renderedFlexDirection = (element: Element) =>
    element.getAttribute('style')?.match(/--flexDirection[^:]*:\s*([^;]+)/)?.[1];

describe('VStack', () => {
    afterEach(cleanup);

    it('keeps the reversed direction when $css is also passed', () => {
        const { container } = render(<VStack reverse $css={{ gap: '$100' }} />);

        expect(renderedFlexDirection(container.firstElementChild!)).toBe('column-reverse');
    });

    it('lets an explicit $css flexDirection win over the default direction', () => {
        const { container } = render(<VStack $css={{ flexDirection: 'row' }} />);

        expect(renderedFlexDirection(container.firstElementChild!)).toBe('row');
    });
});
