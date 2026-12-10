import { useState } from 'react';

import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

import { Dialog } from '.';

// happy-dom reports 0 for scrollHeight and clientHeight, so the Body overflow check only runs here.
const renderDialog = (children: React.ReactNode) =>
    render(
        <Dialog.Root
            defaultOpen
            title="Terms"
            ariaLabels={{ close: 'Close dialog' }}
            action={<Dialog.Action>Agree</Dialog.Action>}
        >
            {children}
        </Dialog.Root>,
    );

const bodyOf = (contentTestId: string) =>
    page.getByTestId(contentTestId).element().parentElement as HTMLElement;

const hasMask = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return (style.maskImage || style.webkitMaskImage || 'none') !== 'none';
};

describe('Dialog body overflow', () => {
    it('fades the bottom edge when the content overflows', async () => {
        await renderDialog(<div data-testid="content" style={{ height: 2000 }} />);

        await expect.poll(() => hasMask(bodyOf('content'))).toBe(true);
    });

    it('leaves the body plain when the content fits', async () => {
        await renderDialog(<p data-testid="content">Short text.</p>);
        await expect.element(page.getByTestId('content')).toBeVisible();

        expect(hasMask(bodyOf('content'))).toBe(false);
    });

    // Known bug: Body measures overflow once on mount (useEffect with []), so growth after opening is missed.
    // Change it.fails to it once Body re-measures, for example with a ResizeObserver.
    it.fails('fades the bottom edge when the content grows after opening', async () => {
        const GrowingContent = () => {
            const [tall, setTall] = useState(false);
            return (
                <div data-testid="content" style={{ height: tall ? 2000 : 20 }}>
                    <button onClick={() => setTall(true)}>Grow</button>
                </div>
            );
        };
        await renderDialog(<GrowingContent />);
        await expect.element(page.getByTestId('content')).toBeVisible();
        expect(hasMask(bodyOf('content'))).toBe(false);

        await page.getByRole('button', { name: 'Grow' }).click();

        await expect.poll(() => hasMask(bodyOf('content'))).toBe(true);
    });
});
