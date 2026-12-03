import { cleanup, render } from '@testing-library/react';

import { VStack } from './v-stack';

const inlineFlexDirectionVar = (element: Element) =>
    element.getAttribute('style')?.match(/--flexDirection[^:]*:\s*([^;]+)/)?.[1];

describe('VStack', () => {
    afterEach(cleanup);

    it('keeps the reversed direction when $css is also passed', () => {
        const { container } = render(<VStack reverse $css={{ gap: '$100' }} />);

        expect(inlineFlexDirectionVar(container.firstElementChild!)).toBe('column-reverse');
    });

    it('lets an explicit $css flexDirection win over the default direction', () => {
        const { container } = render(<VStack $css={{ flexDirection: 'row' }} />);

        expect(inlineFlexDirectionVar(container.firstElementChild!)).toBe('row');
    });
});
