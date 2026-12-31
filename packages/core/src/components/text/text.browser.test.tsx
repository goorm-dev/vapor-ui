import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

import { Text } from './text';

const letterSpacingOf = (element: HTMLElement) => getComputedStyle(element).letterSpacing;

describe('Text', () => {
    it('keeps zero letter spacing inside a parent with letter spacing', async () => {
        await render(
            <div data-testid="parent" style={{ letterSpacing: '5px' }}>
                <Text typography="code1">code</Text>
            </div>,
        );
        const parent = page.getByTestId('parent').element() as HTMLElement;
        const text = page.getByText('code').element() as HTMLElement;

        expect(letterSpacingOf(parent)).toBe('5px');
        expect(['normal', '0px']).toContain(letterSpacingOf(text));
    });
});
