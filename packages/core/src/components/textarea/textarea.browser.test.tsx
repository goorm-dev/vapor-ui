import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { Textarea } from './textarea';

const FOUR_LINES = 'Line 1\nLine 2\nLine 3\nLine 4';

const heightOf = (element: HTMLElement) => element.getBoundingClientRect().height;

describe('Textarea', () => {
    describe('prop: autoResize', () => {
        it('grows with the content and shrinks back when cleared', async () => {
            await render(<Textarea autoResize aria-label="Message" />);
            const locator = page.getByRole('textbox', { name: 'Message' });
            const textarea = locator.element() as HTMLElement;
            const emptyHeight = heightOf(textarea);

            await userEvent.type(locator, FOUR_LINES);
            await expect.poll(() => heightOf(textarea)).toBeGreaterThan(emptyHeight);

            await userEvent.clear(locator);
            await expect.poll(() => heightOf(textarea)).toBe(emptyHeight);
        });

        it('keeps its height when autoResize is false', async () => {
            await render(<Textarea autoResize={false} aria-label="Message" />);
            const locator = page.getByRole('textbox', { name: 'Message' });
            const textarea = locator.element() as HTMLElement;
            const emptyHeight = heightOf(textarea);

            await userEvent.type(locator, FOUR_LINES);

            await expect.poll(() => heightOf(textarea)).toBe(emptyHeight);
        });
    });
});
